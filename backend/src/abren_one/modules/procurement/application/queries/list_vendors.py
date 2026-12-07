from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.procurement.domain.exceptions import ProcurementError
from abren_one.modules.procurement.models import Vendor
from abren_one.platform.common.context import ExecutionContext
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class VendorSummaryResult:
    id: UUID
    name: str
    vendor_type: str
    tax_id: str
    country: str
    contact_name: str
    email: str
    is_active: bool
    verification_status: str
    default_currency: str


def execute_paginated(
    context: ExecutionContext,
    vendor_type: str | None = None,
    is_active: bool | None = None,
    verification_status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[VendorSummaryResult]:
    """List vendors for the active organization with offset pagination."""
    if context.organization_id is None:
        raise ProcurementError("Organization context is required.")

    qs = Vendor.objects.filter(organization_id=context.organization_id)
    if vendor_type:
        qs = qs.filter(vendor_type=vendor_type)
    if is_active is not None:
        qs = qs.filter(is_active=is_active)
    if verification_status:
        qs = qs.filter(verification_status=verification_status)
    term = (search or "").strip()
    if term:
        qs = qs.filter(
            Q(name__icontains=term)
            | Q(tax_id__icontains=term)
            | Q(contact_name__icontains=term)
            | Q(email__icontains=term)
        )

    total, vendors = paginate_queryset(qs.order_by("name", "id"), limit=limit, offset=offset)
    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            VendorSummaryResult(
                id=v.id,
                name=v.name,
                vendor_type=v.vendor_type,
                tax_id=v.tax_id,
                country=v.country,
                contact_name=v.contact_name,
                email=v.email,
                is_active=v.is_active,
                verification_status=v.verification_status,
                default_currency=v.default_currency,
            )
            for v in vendors
        ],
    )


def execute(
    context: ExecutionContext,
    vendor_type: str | None = None,
    is_active: bool | None = None,
    verification_status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[VendorSummaryResult]:
    """List vendors for the active organization with optional filters."""
    return execute_paginated(
        context=context,
        vendor_type=vendor_type,
        is_active=is_active,
        verification_status=verification_status,
        search=search,
        limit=limit,
        offset=offset,
    ).results
