from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.beneficiaries.models import Beneficiary
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class BeneficiarySummaryResult:
    id: UUID
    organization_id: UUID
    beneficiary_type: str
    identification_number: str
    display_name: str
    status: str
    vulnerability_level: str
    is_active: bool


def execute_paginated(
    *,
    organization_id: UUID,
    status: str | None = None,
    beneficiary_type: str | None = None,
    vulnerability_level: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[BeneficiarySummaryResult]:
    """List beneficiaries for an organization with offset pagination and filters."""
    qs = Beneficiary.objects.filter(organization_id=organization_id)
    if status is not None:
        qs = qs.filter(status=status)
    if beneficiary_type is not None:
        qs = qs.filter(beneficiary_type=beneficiary_type)
    if vulnerability_level is not None:
        qs = qs.filter(vulnerability_level=vulnerability_level)
    term = (search or "").strip()
    if term:
        qs = qs.filter(
            Q(first_name__icontains=term)
            | Q(last_name__icontains=term)
            | Q(household_name__icontains=term)
            | Q(identification_number__icontains=term)
            | Q(contact_phone__icontains=term)
        )

    total, beneficiaries = paginate_queryset(qs.order_by("-created_at", "id"), limit=limit, offset=offset)
    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            BeneficiarySummaryResult(
                id=b.id,
                organization_id=b.organization_id,
                beneficiary_type=b.beneficiary_type,
                identification_number=b.identification_number,
                display_name=b.display_name,
                status=b.status,
                vulnerability_level=b.vulnerability_level,
                is_active=b.is_active,
            )
            for b in beneficiaries
        ],
    )


def execute(
    *,
    organization_id: UUID,
    status: str | None = None,
    beneficiary_type: str | None = None,
    vulnerability_level: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[BeneficiarySummaryResult]:
    """List beneficiaries for an organization, with optional status and type filters."""
    return execute_paginated(
        organization_id=organization_id,
        status=status,
        beneficiary_type=beneficiary_type,
        vulnerability_level=vulnerability_level,
        search=search,
        limit=limit,
        offset=offset,
    ).results
