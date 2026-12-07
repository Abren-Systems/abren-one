from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.fundraising.models import Donor
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class DonorSummaryResult:
    id: UUID
    organization_id: UUID
    name: str
    donor_type: str
    email: str
    status: str
    is_active: bool


def execute_paginated(
    organization_id: UUID,
    donor_type: str | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[DonorSummaryResult]:
    """List donors belonging to the active organization with offset pagination."""
    qs = Donor.objects.filter(organization_id=organization_id)
    if donor_type is not None:
        qs = qs.filter(donor_type=donor_type)
    if status is not None:
        qs = qs.filter(status=status)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(name__icontains=term) | Q(email__icontains=term))
    total, donors = paginate_queryset(qs.order_by("name", "id"), limit=limit, offset=offset)
    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            DonorSummaryResult(
                id=d.id,
                organization_id=d.organization_id,
                name=d.name,
                donor_type=d.donor_type,
                email=d.email,
                status=d.status,
                is_active=d.is_active,
            )
            for d in donors
        ],
    )


def execute(
    organization_id: UUID,
    donor_type: str | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[DonorSummaryResult]:
    """List all donors belonging to the active organization (§6.3)."""
    return execute_paginated(
        organization_id=organization_id,
        donor_type=donor_type,
        status=status,
        search=search,
        limit=limit,
        offset=offset,
    ).results
