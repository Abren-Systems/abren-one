from dataclasses import dataclass
from decimal import Decimal
from uuid import UUID

from django.db.models import Q

from abren_one.modules.fundraising.models import Grant
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class GrantSummaryResult:
    id: UUID
    organization_id: UUID
    donor_id: UUID
    title: str
    reference_code: str
    total_amount: Decimal
    currency: str
    status: str
    is_active: bool


def execute_paginated(
    organization_id: UUID,
    donor_id: UUID | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[GrantSummaryResult]:
    """List grants for the active organization with offset pagination."""
    qs = Grant.objects.filter(organization_id=organization_id)
    if donor_id is not None:
        qs = qs.filter(donor_id=donor_id)
    if status is not None:
        qs = qs.filter(status=status)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(title__icontains=term) | Q(reference_code__icontains=term))

    total, grants = paginate_queryset(qs.order_by("-start_date", "id"), limit=limit, offset=offset)
    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            GrantSummaryResult(
                id=g.id,
                organization_id=g.organization_id,
                donor_id=g.donor_id,
                title=g.title,
                reference_code=g.reference_code,
                total_amount=g.total_amount,
                currency=g.currency,
                status=g.status,
                is_active=g.is_active,
            )
            for g in grants
        ],
    )


def execute(
    organization_id: UUID,
    donor_id: UUID | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[GrantSummaryResult]:
    """List grants for the active organization (§6.3)."""
    return execute_paginated(
        organization_id=organization_id,
        donor_id=donor_id,
        status=status,
        search=search,
        limit=limit,
        offset=offset,
    ).results
