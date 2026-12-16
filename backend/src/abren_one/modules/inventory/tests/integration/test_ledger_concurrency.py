"""PostgreSQL-backed concurrency tests for the inventory system of record.

The stock ledger and its materialised balances are the core of Abren One's
inventory system of record, so the guarantees that keep them correct under
concurrency have to be proven, not assumed. ``SELECT ... FOR UPDATE`` is a
silent no-op on SQLite, which is why this module is skipped unless the database
is PostgreSQL::

    uv run pytest -m concurrency --ds=config.settings.test_postgres

Each test drives two threads against the same logical row and asserts the
outcome equals what a strictly serial execution would produce.
"""

from __future__ import annotations

import threading
from collections.abc import Callable
from datetime import date
from decimal import Decimal
from uuid import UUID, uuid4

import pytest
from django.db import connections
from django.db.models import Sum

from abren_one.modules.inventory.application.balance_service import (
    LedgerPostingLine,
    post_ledger_entries,
)
from abren_one.modules.inventory.domain.value_objects import (
    StockTransactionStatus,
    StockTransactionType,
)
from abren_one.modules.inventory.models import (
    Item,
    StockBalance,
    StockLedgerEntry,
    StockTransaction,
    Warehouse,
)
from abren_one.modules.inventory.public import (
    CreateItemCategoryInput,
    CreateItemInput,
    CreateWarehouseInput,
    InventoryError,
    ReceivePurchasedStockInput,
    ReceivePurchasedStockLineInput,
    create_item,
    create_item_category,
    create_warehouse,
    receive_purchased_stock,
)
from abren_one.modules.organizations.public import (
    CreateOrganizationInput,
    create_organization,
)
from abren_one.modules.procurement.public import (
    CreatePurchaseOrderInput,
    CreatePurchaseOrderItemInput,
    CreateVendorInput,
    InspectGoodsReceiptInput,
    InspectReceiptItemInput,
    IssuePurchaseOrderInput,
    RecordGoodsReceiptInput,
    RecordReceiptItemInput,
    create_purchase_order,
    create_vendor,
    get_commitment_detail,
    get_grn_details,
    inspect_goods_receipt,
    issue_purchase_order,
    record_goods_receipt,
)
from abren_one.platform.authorization.roles import Role
from abren_one.platform.common.context import ActorType, ExecutionContext

pytestmark = [
    pytest.mark.concurrency,
    pytest.mark.skipif(
        connections["default"].vendor != "postgresql",
        reason="Row-level locking (select_for_update) is a no-op on SQLite; run with "
        "--ds=config.settings.test_postgres.",
    ),
]


def _race(worker_a: Callable[[], None], worker_b: Callable[[], None]) -> list[Exception]:
    """Run two workers in parallel, synced on a barrier, and collect any errors.

    Each worker gets its own database connection (Django connections are
    thread-local); the barrier maximises overlap of the critical section. The
    worker connections are closed on the way out so the test teardown's table
    flush is never blocked.
    """
    barrier = threading.Barrier(2, timeout=20)
    errors: list[Exception] = []

    def _run(worker: Callable[[], None]) -> None:
        try:
            barrier.wait()
            worker()
        except Exception as exc:
            errors.append(exc)
        finally:
            connections.close_all()

    threads = [threading.Thread(target=_run, args=(worker,)) for worker in (worker_a, worker_b)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)
    assert not any(thread.is_alive() for thread in threads), "a concurrency worker did not finish"
    return errors


def _provision_inventory_org() -> tuple[UUID, ExecutionContext, UUID, UUID]:
    """Create an organization, warehouse, and item through public module APIs."""
    init_ctx = ExecutionContext(
        actor_type=ActorType.SYSTEM,
        actor_id=None,
        organization_id=None,
        correlation_id=uuid4(),
    )
    org_id = create_organization(
        CreateOrganizationInput(
            context=init_ctx,
            name="Ledger Concurrency Org",
            slug=f"ledger-conc-{uuid4().hex[:8]}",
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
        CreateItemCategoryInput(context=ctx, name="Concurrency Supplies", code=f"CONC-{uuid4().hex[:6]}")
    ).category_id
    item_id = create_item(
        CreateItemInput(
            context=ctx,
            category_id=category_id,
            item_code=f"CONC-ITEM-{uuid4().hex[:6]}",
            name="Racing Widget",
            unit_of_measure="unit",
        )
    ).item_id
    warehouse_id = create_warehouse(
        CreateWarehouseInput(context=ctx, name="Race Warehouse", code=f"WH-CONC-{uuid4().hex[:6]}")
    ).warehouse_id

    return org_id, ctx, warehouse_id, item_id


def _create_posted_transaction(org_id: UUID, warehouse_id: UUID, number: str) -> StockTransaction:
    return StockTransaction.objects.create(
        organization_id=org_id,
        transaction_number=number,
        transaction_type=StockTransactionType.RECEIPT_OPENING.value,
        status=StockTransactionStatus.POSTED.value,
        destination_warehouse_id=warehouse_id,
        transaction_date=date(2026, 3, 1),
        executed_by=uuid4(),
    )


def _provision_accepted_receipt(org_id: UUID, ctx: ExecutionContext) -> tuple[UUID, UUID]:
    """Create an issued PO with one fully-accepted GRN line; return (grn_id, po_item_id)."""
    vendor_id = create_vendor(
        CreateVendorInput(context=ctx, name=f"Race Vendor {uuid4().hex[:6]}", vendor_type="goods")
    ).vendor_id
    order_id = create_purchase_order(
        CreatePurchaseOrderInput(
            context=ctx,
            vendor_id=vendor_id,
            currency="ETB",
            items=[
                CreatePurchaseOrderItemInput(
                    description="Race Item",
                    quantity=Decimal("100.00"),
                    unit="unit",
                    unit_price=Decimal("10.00"),
                )
            ],
        )
    ).order_id
    issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=order_id))

    po_item_id = get_commitment_detail(org_id, order_id).items[0].po_item_id
    receipt_id = record_goods_receipt(
        RecordGoodsReceiptInput(
            context=ctx,
            purchase_order_id=order_id,
            received_date=date(2026, 3, 1),
            items=[RecordReceiptItemInput(po_item_id=po_item_id, quantity_received=Decimal("100.00"))],
        )
    ).receipt_id

    grn_item_id = next(
        item.grn_item_id for item in get_grn_details(org_id, receipt_id).items if item.po_item_id == po_item_id
    )
    inspect_goods_receipt(
        InspectGoodsReceiptInput(
            context=ctx,
            receipt_id=receipt_id,
            inspections=[
                InspectReceiptItemInput(
                    grn_item_id=grn_item_id,
                    quantity_accepted=Decimal("100.00"),
                    quantity_rejected=Decimal("0.00"),
                )
            ],
        )
    )
    return receipt_id, po_item_id


@pytest.mark.django_db(transaction=True)
def test_concurrent_first_receipts_create_a_single_balance() -> None:
    """Two simultaneous first receipts of a new item must serialize on the balance row.

    Regression test for the fetch-or-create race in ``post_ledger_entries``: a
    plain lock-then-create locks nothing while the balance row does not exist
    yet, so both callers INSERT and the loser aborts on the partial unique
    constraints. The command layer is bypassed deliberately — a separate
    document-number race would otherwise obscure this one.
    """
    org_id, _ctx, warehouse_id, item_id = _provision_inventory_org()

    # Pre-load the shared objects so both workers enter the balance section
    # immediately after the barrier, maximising the window for the race.
    item = Item.objects.get(id=item_id)
    warehouse = Warehouse.objects.get(id=warehouse_id)
    txn_a = _create_posted_transaction(org_id, warehouse_id, f"TXN-CONC-A-{uuid4().hex[:6]}")
    txn_b = _create_posted_transaction(org_id, warehouse_id, f"TXN-CONC-B-{uuid4().hex[:6]}")

    qty_a = Decimal("40.00")
    qty_b = Decimal("60.00")

    def _post(transaction: StockTransaction, quantity: Decimal) -> None:
        post_ledger_entries(
            transaction,
            [
                LedgerPostingLine(
                    item=item,
                    warehouse=warehouse,
                    location=None,
                    batch=None,
                    quantity=quantity,
                )
            ],
        )

    errors = _race(lambda: _post(txn_a, qty_a), lambda: _post(txn_b, qty_b))
    assert errors == [], f"concurrent first receipts raised: {errors!r}"

    balances = StockBalance.objects.filter(
        organization_id=org_id,
        warehouse_id=warehouse_id,
        item_id=item_id,
        location__isnull=True,
        batch__isnull=True,
    )
    assert balances.count() == 1, "concurrent first receipts created duplicate balance rows"

    balance = balances.get()
    assert balance.quantity_on_hand == qty_a + qty_b

    # Invariant: the materialised balance must equal the sum of the ledger.
    ledger_total = StockLedgerEntry.objects.filter(
        organization_id=org_id,
        warehouse_id=warehouse_id,
        item_id=item_id,
    ).aggregate(total=Sum("quantity"))["total"]
    assert ledger_total == balance.quantity_on_hand
    assert StockLedgerEntry.objects.filter(organization_id=org_id).count() == 2


@pytest.mark.django_db(transaction=True)
def test_concurrent_purchase_intakes_cannot_over_receive() -> None:
    """Two simultaneous intakes of the same accepted GRN line must not over-receive.

    Regression test for the over-receipt TOCTOU: the "already received"
    aggregation reads the ledger without locking anything, so without the
    goods-receipt row lock both intakes can pass the guard and post twice.
    """
    org_id, ctx, warehouse_id, item_id = _provision_inventory_org()
    grn_id, po_item_id = _provision_accepted_receipt(org_id, ctx)

    requested = Decimal("60.00")  # accepted is 100.00, so only one intake of 60 is legal

    def _intake() -> None:
        receive_purchased_stock(
            ReceivePurchasedStockInput(
                context=ctx,
                warehouse_id=warehouse_id,
                goods_receipt_id=grn_id,
                transaction_date=date(2026, 3, 2),
                lines=[
                    ReceivePurchasedStockLineInput(
                        po_item_id=po_item_id,
                        item_id=item_id,
                        quantity=requested,
                    )
                ],
            )
        )

    errors = _race(_intake, _intake)

    assert len(errors) == 1, f"expected exactly one intake to be rejected, got: {errors!r}"
    assert isinstance(errors[0], InventoryError)
    assert "exceeds remaining accepted" in str(errors[0])

    balance = StockBalance.objects.get(
        organization_id=org_id,
        warehouse_id=warehouse_id,
        item_id=item_id,
        location__isnull=True,
        batch__isnull=True,
    )
    assert balance.quantity_on_hand == requested

    received = StockLedgerEntry.objects.filter(
        transaction__goods_receipt_id=grn_id,
        po_item_id=po_item_id,
        quantity__gt=0,
    ).aggregate(total=Sum("quantity"))["total"]
    assert received == requested
    assert StockLedgerEntry.objects.filter(transaction__goods_receipt_id=grn_id).count() == 1


@pytest.mark.django_db(transaction=True)
def test_concurrent_receipts_to_an_existing_balance_do_not_lose_updates() -> None:
    """Two simultaneous postings to an existing balance must serialize on the row lock.

    Covers the other half of the balance race in ``post_ledger_entries``: once the
    row exists, dropping the ``select_for_update`` lock turns the read-modify-write
    into a lost update — both writers read the same starting quantity and the
    second overwrites the first. The command layer is bypassed for the same reason
    as the first-receipt test above.
    """
    org_id, _ctx, warehouse_id, item_id = _provision_inventory_org()

    item = Item.objects.get(id=item_id)
    warehouse = Warehouse.objects.get(id=warehouse_id)

    # Seed the balance row so both workers take the lock-the-existing-row path.
    seed_txn = _create_posted_transaction(org_id, warehouse_id, f"TXN-SEED-{uuid4().hex[:6]}")
    post_ledger_entries(
        seed_txn,
        [LedgerPostingLine(item=item, warehouse=warehouse, location=None, batch=None, quantity=Decimal("10.00"))],
    )

    txn_a = _create_posted_transaction(org_id, warehouse_id, f"TXN-EXIST-A-{uuid4().hex[:6]}")
    txn_b = _create_posted_transaction(org_id, warehouse_id, f"TXN-EXIST-B-{uuid4().hex[:6]}")

    qty_a = Decimal("30.00")
    qty_b = Decimal("50.00")

    def _post(transaction: StockTransaction, quantity: Decimal) -> None:
        post_ledger_entries(
            transaction,
            [LedgerPostingLine(item=item, warehouse=warehouse, location=None, batch=None, quantity=quantity)],
        )

    errors = _race(lambda: _post(txn_a, qty_a), lambda: _post(txn_b, qty_b))
    assert errors == [], f"concurrent postings raised: {errors!r}"

    balance = StockBalance.objects.get(
        organization_id=org_id,
        warehouse_id=warehouse_id,
        item_id=item_id,
        location__isnull=True,
        batch__isnull=True,
    )
    assert balance.quantity_on_hand == Decimal("10.00") + qty_a + qty_b

    ledger_total = StockLedgerEntry.objects.filter(
        organization_id=org_id, warehouse_id=warehouse_id, item_id=item_id
    ).aggregate(total=Sum("quantity"))["total"]
    assert ledger_total == balance.quantity_on_hand
    assert StockLedgerEntry.objects.filter(organization_id=org_id).count() == 3
