"""Standing invariants for goods receipts (the source documents behind the stock ledger).

A receipt note is written once, and each of its line items is frozen the moment
inspection reconciles it — the same provenance argument that freezes a donation.
The model layer refuses single-row rewrites and the ``ImmutableRecordMixin``
refuses the bulk ORM paths; the PostgreSQL triggers that close the final gap —
raw SQL — are PostgreSQL-only, so those checks carry the ``postgres`` marker and
are skipped on SQLite:

    uv run pytest -m "concurrency or postgres" --ds=config.settings.test_postgres
"""

from __future__ import annotations

import uuid
from datetime import date
from decimal import Decimal
from uuid import UUID

import pytest
from django.db import IntegrityError, connection, transaction

from abren_one.modules.organizations.public import (
    CreateOrganizationInput,
    create_organization,
)
from abren_one.modules.procurement.application.commands.create_purchase_order import (
    CreatePurchaseOrderInput,
    CreatePurchaseOrderItemInput,
)
from abren_one.modules.procurement.application.commands.create_purchase_order import (
    execute as create_purchase_order,
)
from abren_one.modules.procurement.application.commands.create_vendor import (
    CreateVendorInput,
)
from abren_one.modules.procurement.application.commands.create_vendor import (
    execute as create_vendor,
)
from abren_one.modules.procurement.application.commands.inspect_goods_receipt import (
    InspectGoodsReceiptInput,
    InspectReceiptItemInput,
)
from abren_one.modules.procurement.application.commands.inspect_goods_receipt import (
    execute as inspect_goods_receipt,
)
from abren_one.modules.procurement.application.commands.issue_purchase_order import (
    IssuePurchaseOrderInput,
)
from abren_one.modules.procurement.application.commands.issue_purchase_order import (
    execute as issue_purchase_order,
)
from abren_one.modules.procurement.application.commands.record_goods_receipt import (
    RecordGoodsReceiptInput,
    RecordReceiptItemInput,
)
from abren_one.modules.procurement.application.commands.record_goods_receipt import (
    execute as record_goods_receipt,
)
from abren_one.modules.procurement.domain.exceptions import ImmutableReceiptError
from abren_one.modules.procurement.models import (
    GoodsReceiptItem,
    GoodsReceiptNote,
    PurchaseOrder,
)
from abren_one.platform.common.context import ActorType, ExecutionContext

pytestmark = pytest.mark.django_db

requires_postgres = pytest.mark.skipif(
    connection.vendor != "postgresql",
    reason="Database-level immutability triggers are PostgreSQL-only; run with --ds=config.settings.test_postgres.",
)


@pytest.fixture
def receipt_org() -> tuple[UUID, ExecutionContext]:
    """An active organisation with an admin execution context."""
    init_ctx = ExecutionContext(
        actor_type=ActorType.SYSTEM,
        actor_id=None,
        organization_id=None,
        correlation_id=uuid.uuid4(),
    )
    org_id = create_organization(
        CreateOrganizationInput(
            context=init_ctx,
            name="Receipt Invariants Org",
            slug=f"receipt-inv-{uuid.uuid4().hex[:8]}",
        )
    ).organization_id

    ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=uuid.uuid4(),
        organization_id=org_id,
        actor_role="admin",
        correlation_id=uuid.uuid4(),
    )
    return org_id, ctx


def _record_receipt(
    ctx: ExecutionContext, quantity: Decimal = Decimal("20")
) -> tuple[GoodsReceiptNote, GoodsReceiptItem]:
    """Record an uninspected receipt of ``quantity`` against a freshly issued order."""
    vendor = create_vendor(CreateVendorInput(context=ctx, name=f"Supplier {uuid.uuid4().hex[:6]}"))
    order = create_purchase_order(
        CreatePurchaseOrderInput(
            context=ctx,
            vendor_id=vendor.vendor_id,
            items=[
                CreatePurchaseOrderItemInput(
                    description="Rice 50kg",
                    quantity=quantity,
                    unit="bags",
                    unit_price=Decimal("80.00"),
                )
            ],
        )
    )
    issue_purchase_order(IssuePurchaseOrderInput(context=ctx, order_id=order.order_id))

    po = PurchaseOrder.objects.get(id=order.order_id)
    po_item = po.items.first()
    assert po_item is not None

    result = record_goods_receipt(
        RecordGoodsReceiptInput(
            context=ctx,
            purchase_order_id=po.id,
            received_date=date.today(),
            items=[RecordReceiptItemInput(po_item_id=po_item.id, quantity_received=quantity)],
        )
    )
    grn = GoodsReceiptNote.objects.get(id=result.receipt_id)
    return grn, grn.items.get()


def test_bulk_orm_mutation_of_a_goods_receipt_is_rejected(receipt_org: tuple[UUID, ExecutionContext]) -> None:
    """The bulk ORM paths cannot rewrite or erase a recorded receipt note."""
    _org_id, ctx = receipt_org
    grn, _item = _record_receipt(ctx)

    with pytest.raises(ImmutableReceiptError, match="immutable and cannot be updated"):
        GoodsReceiptNote.objects.filter(id=grn.id).update(inspection_notes="tampered")

    with pytest.raises(ImmutableReceiptError, match="immutable and cannot be deleted"):
        GoodsReceiptNote.objects.all().delete()

    grn.refresh_from_db()
    assert grn.inspection_notes == ""


def test_receipt_item_is_mutable_until_inspected_then_frozen(receipt_org: tuple[UUID, ExecutionContext]) -> None:
    """Bulk rewrites are always refused; inspection freezes the item at the model layer."""
    _org_id, ctx = receipt_org
    grn, item = _record_receipt(ctx)
    assert item.is_inspected is False

    with pytest.raises(ImmutableReceiptError, match="immutable and cannot be updated"):
        GoodsReceiptItem.objects.filter(id=item.id).update(quantity_accepted=Decimal("20.00"))

    # The legitimate inspection path must still be able to reconcile the item.
    inspect_goods_receipt(
        InspectGoodsReceiptInput(
            context=ctx,
            receipt_id=grn.id,
            inspections=[
                InspectReceiptItemInput(
                    grn_item_id=item.id,
                    quantity_accepted=Decimal("18"),
                    quantity_rejected=Decimal("2"),
                    rejection_reason="Moisture damage",
                )
            ],
        )
    )

    item.refresh_from_db()
    assert item.is_inspected is True
    assert item.quantity_accepted == Decimal("18.00")

    item.quantity_accepted = Decimal("20.00")
    with pytest.raises(ImmutableReceiptError):
        item.save()

    with pytest.raises(ImmutableReceiptError):
        item.delete()

    item.refresh_from_db()
    assert item.quantity_accepted == Decimal("18.00")


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_blocks_raw_sql_rewrites_to_receipts(receipt_org: tuple[UUID, ExecutionContext]) -> None:
    """Raw SQL against a recorded receipt note is rejected by the database."""
    _org_id, ctx = receipt_org
    grn, _item = _record_receipt(ctx)
    grn_id = grn.id

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute(
            "UPDATE procurement_goods_receipt_note SET inspection_notes = 'tampered' WHERE id = %s",
            [grn_id],
        )

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM procurement_goods_receipt_note WHERE id = %s", [grn_id])

    assert GoodsReceiptNote.objects.get(id=grn_id).inspection_notes == ""


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_freezes_only_inspected_receipt_items(receipt_org: tuple[UUID, ExecutionContext]) -> None:
    """The item trigger must not over-block: uninspected items stay writable."""
    _org_id, ctx = receipt_org
    grn, item = _record_receipt(ctx)
    item_id = item.id

    # Positive control: an uninspected item is still writable by raw SQL.
    with transaction.atomic(), connection.cursor() as cursor:
        cursor.execute(
            "UPDATE procurement_goods_receipt_item SET quantity_accepted = 5 WHERE id = %s",
            [item_id],
        )
    assert GoodsReceiptItem.objects.get(id=item_id).quantity_accepted == Decimal("5.00")

    inspect_goods_receipt(
        InspectGoodsReceiptInput(
            context=ctx,
            receipt_id=grn.id,
            inspections=[
                InspectReceiptItemInput(
                    grn_item_id=item_id,
                    quantity_accepted=Decimal("18"),
                    quantity_rejected=Decimal("2"),
                )
            ],
        )
    )

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute(
            "UPDATE procurement_goods_receipt_item SET quantity_accepted = 20 WHERE id = %s",
            [item_id],
        )

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM procurement_goods_receipt_item WHERE id = %s", [item_id])

    assert GoodsReceiptItem.objects.get(id=item_id).quantity_accepted == Decimal("18.00")


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_leaves_an_uninspected_receipt_item_removable(
    receipt_org: tuple[UUID, ExecutionContext],
) -> None:
    """The item trigger must not over-block: an uninspected line is still removable.

    Mirrors the update positive control above for the DELETE half of the trigger,
    so the ``WHEN (OLD.is_inspected)`` guard is proven to freeze only what it should.
    """
    _org_id, ctx = receipt_org
    _grn, item = _record_receipt(ctx)
    item_id = item.id

    with transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM procurement_goods_receipt_item WHERE id = %s", [item_id])

    assert not GoodsReceiptItem.objects.filter(id=item_id).exists()
