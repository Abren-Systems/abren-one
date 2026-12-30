"""Standing invariants for the inventory system of record.

The stock ledger is append-only and ``StockBalance`` rows are a projection of
it, so two properties must hold after *any* sequence of stock commands:

1. every balance equals the algebraic sum of its ledger entries, and
2. ledger keys and balance rows are one-to-one (no orphan ledger movement, no
   phantom balance row).

These are asserted here as a standing suite rather than incidentally inside a
single concurrency test, so a regression in any stock command fails fast.

The database-level immutability triggers are PostgreSQL-only, so those checks
carry the ``postgres`` marker and are skipped on SQLite:

    uv run pytest -m postgres --ds=config.settings.test_postgres
"""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from io import StringIO
from uuid import UUID, uuid4

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import IntegrityError, connection, transaction
from django.db.models import Sum

from abren_one.modules.inventory.domain.exceptions import ImmutableStockTransactionError
from abren_one.modules.inventory.domain.value_objects import (
    StockTransactionStatus,
    StockTransactionType,
)
from abren_one.modules.inventory.models import (
    StockBalance,
    StockLedgerEntry,
    StockTransaction,
)
from abren_one.modules.inventory.public import (
    CreateItemCategoryInput,
    CreateItemInput,
    CreateWarehouseInput,
    IssueLineInput,
    IssueStockInput,
    OpeningStockLineInput,
    ReceiveOpeningStockInput,
    create_item,
    create_item_category,
    create_warehouse,
    issue_stock,
    receive_opening_stock,
)
from abren_one.modules.organizations.public import (
    CreateOrganizationInput,
    create_organization,
)
from abren_one.platform.authorization.roles import Role
from abren_one.platform.common.context import ActorType, ExecutionContext

pytestmark = pytest.mark.django_db

requires_postgres = pytest.mark.skipif(
    connection.vendor != "postgresql",
    reason="Database-level immutability triggers are PostgreSQL-only; run with --ds=config.settings.test_postgres.",
)


def _key(
    warehouse_id: UUID, location_id: UUID | None, item_id: UUID, batch_id: UUID | None
) -> tuple[UUID, UUID | None, UUID, UUID | None]:
    return (warehouse_id, location_id, item_id, batch_id)


def _assert_inventory_invariants(org_id: UUID) -> None:
    """Assert balance == Σ(ledger) per key and that keys and balances are 1:1."""
    aggregated = {
        _key(row["warehouse_id"], row["location_id"], row["item_id"], row["batch_id"]): row["ledger_total"]
        for row in StockLedgerEntry.objects.filter(organization_id=org_id)
        .values("warehouse_id", "location_id", "item_id", "batch_id")
        .annotate(ledger_total=Sum("quantity"))
    }

    balances = list(StockBalance.objects.filter(organization_id=org_id))
    for balance in balances:
        key = _key(balance.warehouse_id, balance.location_id, balance.item_id, balance.batch_id)
        assert key in aggregated, f"balance row without any ledger entries: {key}"
        assert balance.quantity_on_hand == aggregated.pop(key), (
            f"balance {balance.quantity_on_hand} != ledger sum for key {key}"
        )

    assert aggregated == {}, f"ledger entries without a balance row: {aggregated!r}"


@pytest.fixture
def inventory_org() -> tuple[UUID, ExecutionContext, UUID, UUID]:
    init_ctx = ExecutionContext(
        actor_type=ActorType.SYSTEM,
        actor_id=None,
        organization_id=None,
        correlation_id=uuid4(),
    )
    org_id = create_organization(
        CreateOrganizationInput(
            context=init_ctx,
            name="Ledger Invariants Org",
            slug=f"ledger-inv-{uuid4().hex[:8]}",
        )
    ).organization_id

    ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=uuid4(),
        organization_id=org_id,
        actor_role=Role.ADMIN.value,
        correlation_id=uuid4(),
    )

    category_id = create_item_category(
        CreateItemCategoryInput(context=ctx, name="Invariants Supplies", code=f"INV-{uuid4().hex[:6]}")
    ).category_id
    item_id = create_item(
        CreateItemInput(
            context=ctx,
            category_id=category_id,
            item_code=f"INV-ITEM-{uuid4().hex[:6]}",
            name="Invariant Widget",
            unit_of_measure="unit",
        )
    ).item_id
    warehouse_id = create_warehouse(
        CreateWarehouseInput(context=ctx, name="Invariant Warehouse", code=f"WH-INV-{uuid4().hex[:6]}")
    ).warehouse_id

    return org_id, ctx, warehouse_id, item_id


def test_balance_equals_ledger_sum_across_inbound_and_outbound_movements(
    inventory_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """The projection stays equal to the ledger after receipts and issues."""
    org_id, ctx, warehouse_id, item_id = inventory_org

    receive_opening_stock(
        ReceiveOpeningStockInput(
            context=ctx,
            warehouse_id=warehouse_id,
            transaction_date=date(2026, 3, 1),
            lines=[OpeningStockLineInput(item_id=item_id, quantity=Decimal("100.00"))],
        )
    )
    issue_stock(
        IssueStockInput(
            context=ctx,
            warehouse_id=warehouse_id,
            transaction_date=date(2026, 3, 2),
            lines=[IssueLineInput(item_id=item_id, quantity=Decimal("30.00"))],
        )
    )

    _assert_inventory_invariants(org_id)

    balance = StockBalance.objects.get(
        organization_id=org_id,
        warehouse_id=warehouse_id,
        item_id=item_id,
        location__isnull=True,
        batch__isnull=True,
    )
    assert balance.quantity_on_hand == Decimal("70.00")


def test_ledger_keys_and_balance_rows_are_one_to_one(
    inventory_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """Receiving the same item into two warehouses yields two distinct balances."""
    org_id, ctx, warehouse_id, item_id = inventory_org
    second_warehouse_id = create_warehouse(
        CreateWarehouseInput(context=ctx, name="Second Warehouse", code=f"WH-INV2-{uuid4().hex[:6]}")
    ).warehouse_id

    for target_warehouse in (warehouse_id, second_warehouse_id):
        receive_opening_stock(
            ReceiveOpeningStockInput(
                context=ctx,
                warehouse_id=target_warehouse,
                transaction_date=date(2026, 3, 1),
                lines=[OpeningStockLineInput(item_id=item_id, quantity=Decimal("25.00"))],
            )
        )

    _assert_inventory_invariants(org_id)
    assert StockBalance.objects.filter(organization_id=org_id).count() == 2


def test_bulk_orm_mutation_of_the_ledger_is_rejected(
    inventory_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """The bulk ORM paths cannot rewrite or remove ledger rows."""
    org_id, ctx, warehouse_id, item_id = inventory_org
    receive_opening_stock(
        ReceiveOpeningStockInput(
            context=ctx,
            warehouse_id=warehouse_id,
            transaction_date=date(2026, 3, 1),
            lines=[OpeningStockLineInput(item_id=item_id, quantity=Decimal("40.00"))],
        )
    )
    entry = StockLedgerEntry.objects.get(organization_id=org_id)

    with pytest.raises(ImmutableStockTransactionError):
        StockLedgerEntry.objects.filter(organization_id=org_id).update(quantity=Decimal("9999.00"))

    with pytest.raises(ImmutableStockTransactionError):
        StockLedgerEntry.objects.bulk_update([entry], fields=["quantity"])

    with pytest.raises(ImmutableStockTransactionError):
        StockLedgerEntry.objects.filter(organization_id=org_id).delete()

    entry.refresh_from_db()
    assert entry.quantity == Decimal("40.00")


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_blocks_raw_sql_rewrites(
    inventory_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """Raw SQL — the path the ORM guards cannot see — is rejected by the database."""
    org_id, ctx, warehouse_id, item_id = inventory_org
    received = receive_opening_stock(
        ReceiveOpeningStockInput(
            context=ctx,
            warehouse_id=warehouse_id,
            transaction_date=date(2026, 3, 1),
            lines=[OpeningStockLineInput(item_id=item_id, quantity=Decimal("15.00"))],
        )
    )

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute(
            "UPDATE inventory_stock_ledger_entry SET quantity = 9999 WHERE organization_id = %s",
            [org_id],
        )

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM inventory_stock_ledger_entry WHERE organization_id = %s", [org_id])

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute(
            "UPDATE inventory_stock_transaction SET notes = 'tampered' WHERE id = %s",
            [received.transaction_id],
        )

    assert StockLedgerEntry.objects.filter(organization_id=org_id).aggregate(total=Sum("quantity"))["total"] == Decimal(
        "15.00"
    )


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_freezes_only_posted_transactions(
    inventory_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """The transaction trigger keys off status: posted is frozen, draft is not.

    Complements the rewrite check above by covering the DELETE half of the
    trigger and the ``WHEN (OLD.status = 'posted')`` guard: a draft transaction
    must stay rewritable and removable, or the guard would over-block.
    """
    org_id, ctx, warehouse_id, item_id = inventory_org
    received = receive_opening_stock(
        ReceiveOpeningStockInput(
            context=ctx,
            warehouse_id=warehouse_id,
            transaction_date=date(2026, 3, 1),
            lines=[OpeningStockLineInput(item_id=item_id, quantity=Decimal("25.00"))],
        )
    )

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM inventory_stock_transaction WHERE id = %s", [received.transaction_id])

    draft = StockTransaction.objects.create(
        organization_id=org_id,
        transaction_number=f"DRAFT-{uuid4().hex[:6]}",
        transaction_type=StockTransactionType.RECEIPT_OPENING.value,
        status=StockTransactionStatus.DRAFT.value,
        destination_warehouse_id=warehouse_id,
        transaction_date=date(2026, 3, 1),
        executed_by=uuid4(),
    )

    # Positive control: an unposted transaction is not frozen by the trigger.
    with transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("UPDATE inventory_stock_transaction SET notes = 'reconciling' WHERE id = %s", [draft.id])

    with transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM inventory_stock_transaction WHERE id = %s", [draft.id])

    assert StockTransaction.objects.get(id=received.transaction_id).status == StockTransactionStatus.POSTED.value
    assert not StockTransaction.objects.filter(id=draft.id).exists()


def test_verify_stock_ledger_integrity_command_confirms_a_consistent_ledger(
    inventory_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """The runtime command reproduces the standing invariants on clean data."""
    org_id, ctx, warehouse_id, item_id = inventory_org
    receive_opening_stock(
        ReceiveOpeningStockInput(
            context=ctx,
            warehouse_id=warehouse_id,
            transaction_date=date(2026, 3, 1),
            lines=[OpeningStockLineInput(item_id=item_id, quantity=Decimal("60.00"))],
        )
    )

    out = StringIO()
    call_command("verify_stock_ledger_integrity", organization=str(org_id), stdout=out)

    assert "OK" in out.getvalue()


def test_verify_stock_ledger_integrity_command_fails_on_a_drifting_balance(
    inventory_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """A balance that no longer matches its ledger sum makes the command exit non-zero."""
    org_id, ctx, warehouse_id, item_id = inventory_org
    receive_opening_stock(
        ReceiveOpeningStockInput(
            context=ctx,
            warehouse_id=warehouse_id,
            transaction_date=date(2026, 3, 1),
            lines=[OpeningStockLineInput(item_id=item_id, quantity=Decimal("50.00"))],
        )
    )
    StockBalance.objects.filter(organization_id=org_id).update(quantity_on_hand=Decimal("999.00"))

    err = StringIO()
    with pytest.raises(CommandError):
        call_command("verify_stock_ledger_integrity", organization=str(org_id), stdout=StringIO(), stderr=err)

    assert "balance_mismatch" in err.getvalue()


def test_verify_stock_ledger_integrity_command_fails_on_a_ledger_key_without_a_balance(
    inventory_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """Ledger movements whose balance row has vanished are reported."""
    org_id, ctx, warehouse_id, item_id = inventory_org
    receive_opening_stock(
        ReceiveOpeningStockInput(
            context=ctx,
            warehouse_id=warehouse_id,
            transaction_date=date(2026, 3, 1),
            lines=[OpeningStockLineInput(item_id=item_id, quantity=Decimal("20.00"))],
        )
    )
    StockBalance.objects.filter(organization_id=org_id).delete()

    err = StringIO()
    with pytest.raises(CommandError):
        call_command("verify_stock_ledger_integrity", organization=str(org_id), stdout=StringIO(), stderr=err)

    assert "orphan_ledger_entry" in err.getvalue()


def test_verify_stock_ledger_integrity_command_edge_cases(
    inventory_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """Covers empty default scan, invalid --organization UUID, and populated default scan."""
    out = StringIO()
    call_command("verify_stock_ledger_integrity", stdout=out)
    assert "nothing to verify" in out.getvalue()

    with pytest.raises(CommandError, match="must be a UUID"):
        call_command("verify_stock_ledger_integrity", organization="not-a-uuid")

    _, ctx, warehouse_id, item_id = inventory_org
    receive_opening_stock(
        ReceiveOpeningStockInput(
            context=ctx,
            warehouse_id=warehouse_id,
            transaction_date=date(2026, 3, 1),
            lines=[OpeningStockLineInput(item_id=item_id, quantity=Decimal("10.00"))],
        )
    )
    scan_out = StringIO()
    call_command("verify_stock_ledger_integrity", stdout=scan_out)
    assert "OK" in scan_out.getvalue()
