from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from uuid import UUID

from django.db.models import Q

from abren_one.modules.procurement.domain.exceptions import ProcurementError
from abren_one.modules.procurement.models import PurchaseRequisition
from abren_one.platform.common.context import ExecutionContext
from abren_one.platform.common.pagination import PaginatedResult


@dataclass(frozen=True)
class RequisitionSummaryResult:
    id: UUID
    requisition_number: str
    title: str
    authorization_status: str
    currency: str
    total_estimated_cost: Decimal
    requested_by: UUID
    approved_by: UUID | None
    approved_at: datetime | None
    created_at: datetime
    item_count: int


def execute_paginated(
    context: ExecutionContext,
    authorization_status: str | None = None,
    requested_by: UUID | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[RequisitionSummaryResult]:
    """List purchase requisitions for the active organization with offset pagination."""
    if context.organization_id is None:
        raise ProcurementError("Organization context is required.")

    qs = PurchaseRequisition.objects.filter(organization_id=context.organization_id)
    if authorization_status:
        qs = qs.filter(authorization_status=authorization_status)
    if requested_by:
        qs = qs.filter(requested_by=requested_by)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(requisition_number__icontains=term) | Q(title__icontains=term) | Q(notes__icontains=term))

    total = qs.count()
    _, reqs = (
        total,
        list(qs.prefetch_related("items").order_by("-created_at", "id")[offset : offset + limit]),
    )
    results = [
        RequisitionSummaryResult(
            id=req.id,
            requisition_number=req.requisition_number,
            title=req.title,
            authorization_status=req.authorization_status,
            currency=req.currency,
            total_estimated_cost=req.total_estimated_cost,
            requested_by=req.requested_by,
            approved_by=req.approved_by,
            approved_at=req.approved_at,
            created_at=req.created_at,
            item_count=len(req.items.all()),
        )
        for req in reqs
    ]
    return PaginatedResult(count=total, limit=limit, offset=offset, results=results)


def execute(
    context: ExecutionContext,
    authorization_status: str | None = None,
    requested_by: UUID | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[RequisitionSummaryResult]:
    """List purchase requisitions for the active organization with optional filters."""
    return execute_paginated(
        context=context,
        authorization_status=authorization_status,
        requested_by=requested_by,
        search=search,
        limit=limit,
        offset=offset,
    ).results
