from dataclasses import dataclass
from datetime import date
from uuid import UUID

from django.db.models import Exists, OuterRef, Q

from abren_one.modules.procurement.domain.exceptions import ProcurementError
from abren_one.modules.procurement.models import GoodsReceiptItem, GoodsReceiptNote
from abren_one.platform.common.context import ExecutionContext
from abren_one.platform.common.pagination import PaginatedResult


@dataclass(frozen=True)
class GoodsReceiptSummaryResult:
    id: UUID
    receipt_number: str
    purchase_order_id: UUID
    order_number: str
    receipt_type: str
    received_date: date
    received_by: UUID
    is_correction: bool
    is_fully_inspected: bool
    has_rejections: bool
    item_count: int


def execute_paginated(
    context: ExecutionContext,
    purchase_order_id: UUID | None = None,
    inspection_state: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[GoodsReceiptSummaryResult]:
    """List goods receipts for the active organization with offset pagination."""
    if context.organization_id is None:
        raise ProcurementError("Organization context is required.")

    qs = GoodsReceiptNote.objects.filter(organization_id=context.organization_id)
    if purchase_order_id:
        qs = qs.filter(purchase_order_id=purchase_order_id)

    has_items = Exists(GoodsReceiptItem.objects.filter(goods_receipt=OuterRef("pk")))
    has_uninspected = Exists(GoodsReceiptItem.objects.filter(goods_receipt=OuterRef("pk"), is_inspected=False))
    has_rejected = Exists(GoodsReceiptItem.objects.filter(goods_receipt=OuterRef("pk"), quantity_rejected__gt=0))

    if inspection_state == "pending_inspection":
        qs = qs.filter(~has_items | has_uninspected)
    elif inspection_state == "inspected":
        qs = qs.filter(has_items & ~has_uninspected & ~has_rejected)
    elif inspection_state == "partial":
        qs = qs.filter(has_items & ~has_uninspected & has_rejected)

    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(receipt_number__icontains=term) | Q(purchase_order__order_number__icontains=term))

    total = qs.count()
    grns = (
        qs.select_related("purchase_order")
        .prefetch_related("items")
        .order_by("-received_date", "-created_at", "id")[offset : offset + limit]
    )

    results = [
        GoodsReceiptSummaryResult(
            id=grn.id,
            receipt_number=grn.receipt_number,
            purchase_order_id=grn.purchase_order_id,
            order_number=grn.purchase_order.order_number if grn.purchase_order else "",
            receipt_type=grn.receipt_type,
            received_date=grn.received_date,
            received_by=grn.received_by,
            is_correction=grn.is_correction,
            is_fully_inspected=grn.is_fully_inspected,
            has_rejections=grn.has_rejections,
            item_count=len(grn.items.all()),
        )
        for grn in grns
    ]
    return PaginatedResult(count=total, limit=limit, offset=offset, results=results)


def execute(
    context: ExecutionContext,
    purchase_order_id: UUID | None = None,
    inspection_state: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[GoodsReceiptSummaryResult]:
    """List goods receipts for the active organization with optional PO filter."""
    return execute_paginated(
        context=context,
        purchase_order_id=purchase_order_id,
        inspection_state=inspection_state,
        search=search,
        limit=limit,
        offset=offset,
    ).results
