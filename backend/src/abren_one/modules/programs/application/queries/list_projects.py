from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.programs.models import Project
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class ProjectSummaryResult:
    id: UUID
    organization_id: UUID
    program_id: UUID
    name: str
    status: str
    budget_currency: str


def execute_paginated(
    *,
    organization_id: UUID,
    program_id: UUID | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[ProjectSummaryResult]:
    """List projects for an organization with offset pagination."""
    qs = Project.objects.filter(organization_id=organization_id)
    if program_id is not None:
        qs = qs.filter(program_id=program_id)
    if status is not None:
        qs = qs.filter(status=status)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(name__icontains=term) | Q(description__icontains=term) | Q(budget_currency__icontains=term))
    total, projects = paginate_queryset(qs.order_by("name", "id"), limit=limit, offset=offset)

    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            ProjectSummaryResult(
                id=p.id,
                organization_id=p.organization_id,
                program_id=p.program_id,
                name=p.name,
                status=p.status,
                budget_currency=p.budget_currency,
            )
            for p in projects
        ],
    )


def execute(
    *,
    organization_id: UUID,
    program_id: UUID | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[ProjectSummaryResult]:
    """List projects for an organization, optionally filtered by program and status."""
    return execute_paginated(
        organization_id=organization_id,
        program_id=program_id,
        status=status,
        search=search,
        limit=limit,
        offset=offset,
    ).results
