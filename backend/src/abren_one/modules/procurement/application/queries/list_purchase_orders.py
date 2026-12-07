from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from uuid import UUID

from django.db.models import Q

from abren_one.modules.procurement.domain.exceptions import ProcurementError
from abren_one.modules.procurement.models import PurchaseOrder
from abren_one.platform.common.context import ExecutionContext
from abren_one.platform.common.pagination import PaginatedResult


@dataclass(frozen=True)
class PurchaseOrderSummaryResult:
    id: UUID
    order_number: str
    vendor_id: UUID
    vendor_name: str
    requisition_id: UUID | None
    requisition_number: str
    status: str
    currency: str
    total_amount: Decimal
    payment_terms: str
    issued_at: datetime | None
    created_at: datetime
    item_count: int


def execute_paginated(
    context: ExecutionContext,
    status: str | None = None,
    vendor_id: UUID | None = None,
    requisition_id: UUID | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[PurchaseOrderSummaryResult]:
    """List purchase orders for the active organization with offset pagination."""
    if context.organization_id is None:
        raise ProcurementError("Organization context is required.")

    qs = PurchaseOrder.objects.filter(organization_id=context.organization_id)
    if status:
        qs = qs.filter(status=status)
    if vendor_id:
        qs = qs.filter(vendor_id=vendor_id)
    if requisition_id:
        qs = qs.filter(requisition_id=requisition_id)
    term = (search or "").strip()
    if term:
        qs = qs.filter(
            Q(order_number__icontains=term)
            | Q(vendor__name__icontains=term)
            | Q(requisition__requisition_number__icontains=term)
        )

    total = qs.count()
    orders = (
        qs.select_related("vendor", "requisition")
        .prefetch_related("items")
        .order_by("-created_at", "id")[offset : offset + limit]
    )

    results = [
        PurchaseOrderSummaryResult(
            id=order.id,
            order_number=order.order_number,
            vendor_id=order.vendor_id,
            vendor_name=order.vendor.name if order.vendor else "",
            requisition_id=order.requisition_id,
            requisition_number=order.requisition.requisition_number if order.requisition else "",
            status=order.status,
            currency=order.currency,
            total_amount=order.total_amount,
            payment_terms=order.payment_terms,
            issued_at=order.issued_at,
            created_at=order.created_at,
            item_count=len(order.items.all()),
        )
        for order in orders
    ]
    return PaginatedResult(count=total, limit=limit, offset=offset, results=results)


def execute(
    context: ExecutionContext,
    status: str | None = None,
    vendor_id: UUID | None = None,
    requisition_id: UUID | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[PurchaseOrderSummaryResult]:
    """List purchase orders for the active organization with optional filters."""
    return execute_paginated(
        context=context,
        status=status,
        vendor_id=vendor_id,
        requisition_id=requisition_id,
        search=search,
        limit=limit,
        offset=offset,
    ).results
