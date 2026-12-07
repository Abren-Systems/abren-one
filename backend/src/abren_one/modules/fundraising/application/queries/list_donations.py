from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from uuid import UUID

from django.db.models import Q

from abren_one.modules.fundraising.models import Donation
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class DonationSummaryResult:
    id: UUID
    organization_id: UUID
    donor_id: UUID
    donor_name: str
    grant_id: UUID | None
    amount: Decimal
    currency: str
    received_at: datetime
    payment_method: str
    status: str
    program_id: UUID | None


def execute_paginated(
    organization_id: UUID,
    donor_id: UUID | None = None,
    grant_id: UUID | None = None,
    payment_method: str | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[DonationSummaryResult]:
    """List donations for the active organization with offset pagination."""
    qs = Donation.objects.filter(organization_id=organization_id)
    if donor_id is not None:
        qs = qs.filter(donor_id=donor_id)
    if grant_id is not None:
        qs = qs.filter(grant_id=grant_id)
    if payment_method is not None:
        qs = qs.filter(payment_method=payment_method)
    if status is not None:
        qs = qs.filter(status=status)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(donor__name__icontains=term) | Q(reference__icontains=term))

    total, donations = paginate_queryset(
        qs.select_related("donor").order_by("-received_at", "id"),
        limit=limit,
        offset=offset,
    )
    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            DonationSummaryResult(
                id=d.id,
                organization_id=d.organization_id,
                donor_id=d.donor_id,
                donor_name=d.donor.name,
                grant_id=d.grant_id,
                amount=d.amount,
                currency=d.currency,
                received_at=d.received_at,
                payment_method=d.payment_method,
                status=d.status,
                program_id=d.program_id,
            )
            for d in donations
        ],
    )


def execute(
    organization_id: UUID,
    donor_id: UUID | None = None,
    grant_id: UUID | None = None,
    payment_method: str | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[DonationSummaryResult]:
    """List donations for the active organization (§6.3)."""
    return execute_paginated(
        organization_id=organization_id,
        donor_id=donor_id,
        grant_id=grant_id,
        payment_method=payment_method,
        status=status,
        search=search,
        limit=limit,
        offset=offset,
    ).results
