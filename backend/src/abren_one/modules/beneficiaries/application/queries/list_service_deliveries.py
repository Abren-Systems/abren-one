from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from uuid import UUID

from django.db.models import Q

from abren_one.modules.beneficiaries.models import ServiceDelivery
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class ServiceDeliverySummaryResult:
    id: UUID
    organization_id: UUID
    beneficiary_id: UUID
    beneficiary_name: str
    service_type: str
    status: str
    delivery_date: date
    quantity: Decimal
    unit: str
    program_id: UUID | None
    activity_id: UUID | None


def execute_paginated(
    *,
    organization_id: UUID,
    beneficiary_id: UUID | None = None,
    program_id: UUID | None = None,
    service_type: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[ServiceDeliverySummaryResult]:
    """List service deliveries for an organization with offset pagination."""
    qs = ServiceDelivery.objects.filter(organization_id=organization_id)
    if beneficiary_id is not None:
        qs = qs.filter(beneficiary_id=beneficiary_id)
    if program_id is not None:
        qs = qs.filter(program_id=program_id)
    if service_type is not None:
        qs = qs.filter(service_type=service_type)
    term = (search or "").strip()
    if term:
        qs = qs.filter(
            Q(beneficiary__first_name__icontains=term)
            | Q(beneficiary__last_name__icontains=term)
            | Q(beneficiary__household_name__icontains=term)
            | Q(beneficiary__identification_number__icontains=term)
            | Q(service_type__icontains=term)
            | Q(notes__icontains=term)
        )

    total, deliveries = paginate_queryset(
        qs.select_related("beneficiary").order_by("-delivery_date", "-created_at", "id"),
        limit=limit,
        offset=offset,
    )
    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            ServiceDeliverySummaryResult(
                id=d.id,
                organization_id=d.organization_id,
                beneficiary_id=d.beneficiary_id,
                beneficiary_name=d.beneficiary.display_name,
                service_type=d.service_type,
                status=d.status,
                delivery_date=d.delivery_date,
                quantity=d.quantity,
                unit=d.unit,
                program_id=d.program_id,
                activity_id=d.activity_id,
            )
            for d in deliveries
        ],
    )


def execute(
    *,
    organization_id: UUID,
    beneficiary_id: UUID | None = None,
    program_id: UUID | None = None,
    service_type: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[ServiceDeliverySummaryResult]:
    """List service deliveries for an organization, optionally filtered."""
    return execute_paginated(
        organization_id=organization_id,
        beneficiary_id=beneficiary_id,
        program_id=program_id,
        service_type=service_type,
        search=search,
        limit=limit,
        offset=offset,
    ).results
