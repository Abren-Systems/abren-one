from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.organizations.models import Branch
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class BranchSummaryResult:
    id: UUID
    organization_id: UUID
    name: str
    code: str
    is_headquarters: bool
    is_active: bool


def execute_paginated(
    *,
    organization_id: UUID,
    is_active: bool | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[BranchSummaryResult]:
    """List branches belonging to the organization with offset pagination."""
    qs = Branch.objects.filter(organization_id=organization_id)
    if is_active is not None:
        qs = qs.filter(is_active=is_active)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(name__icontains=term) | Q(code__icontains=term))
    total, branches = paginate_queryset(qs.order_by("name", "id"), limit=limit, offset=offset)
    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            BranchSummaryResult(
                id=b.id,
                organization_id=b.organization_id,
                name=b.name,
                code=b.code,
                is_headquarters=b.is_headquarters,
                is_active=b.is_active,
            )
            for b in branches
        ],
    )


def execute(
    *,
    organization_id: UUID,
    is_active: bool | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[BranchSummaryResult]:
    """List all branches belonging to the organization."""
    return execute_paginated(
        organization_id=organization_id,
        is_active=is_active,
        search=search,
        limit=limit,
        offset=offset,
    ).results
