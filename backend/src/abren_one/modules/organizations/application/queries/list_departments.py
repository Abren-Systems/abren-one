from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.organizations.models import Department
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class DepartmentSummaryResult:
    id: UUID
    organization_id: UUID
    branch_id: UUID | None
    name: str
    code: str
    is_active: bool


def execute_paginated(
    *,
    organization_id: UUID,
    branch_id: UUID | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[DepartmentSummaryResult]:
    """List departments for an organization with offset pagination."""
    qs = Department.objects.filter(organization_id=organization_id)
    if branch_id is not None:
        qs = qs.filter(branch_id=branch_id)
    if is_active is not None:
        qs = qs.filter(is_active=is_active)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(name__icontains=term) | Q(code__icontains=term))
    total, departments = paginate_queryset(qs.order_by("name", "id"), limit=limit, offset=offset)

    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            DepartmentSummaryResult(
                id=d.id,
                organization_id=d.organization_id,
                branch_id=d.branch_id,
                name=d.name,
                code=d.code,
                is_active=d.is_active,
            )
            for d in departments
        ],
    )


def execute(
    *,
    organization_id: UUID,
    branch_id: UUID | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[DepartmentSummaryResult]:
    """List departments for an organization, optionally filtered by branch."""
    return execute_paginated(
        organization_id=organization_id,
        branch_id=branch_id,
        is_active=is_active,
        search=search,
        limit=limit,
        offset=offset,
    ).results
