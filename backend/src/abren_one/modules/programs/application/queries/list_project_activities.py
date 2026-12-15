from dataclasses import dataclass
from datetime import date
from uuid import UUID

from abren_one.modules.programs.models import ProjectActivity
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class ProjectActivitySummaryResult:
    id: UUID
    organization_id: UUID
    project_id: UUID
    name: str
    status: str
    due_date: date | None


def execute_paginated(
    *,
    organization_id: UUID,
    program_id: UUID | None = None,
    project_id: UUID | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[ProjectActivitySummaryResult]:
    """List activities for an organization with offset pagination."""
    qs = ProjectActivity.objects.filter(organization_id=organization_id)
    if program_id is not None:
        qs = qs.filter(project__program_id=program_id)
    if project_id is not None:
        qs = qs.filter(project_id=project_id)
    if status is not None:
        qs = qs.filter(status=status)
    term = (search or "").strip()
    if term:
        qs = qs.filter(name__icontains=term)
    total, activities = paginate_queryset(qs.order_by("created_at", "id"), limit=limit, offset=offset)

    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            ProjectActivitySummaryResult(
                id=a.id,
                organization_id=a.organization_id,
                project_id=a.project_id,
                name=a.name,
                status=a.status,
                due_date=a.due_date,
            )
            for a in activities
        ],
    )


def execute(
    *,
    organization_id: UUID,
    program_id: UUID | None = None,
    project_id: UUID | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[ProjectActivitySummaryResult]:
    """List activities for an organization, optionally filtered by project and status."""
    return execute_paginated(
        organization_id=organization_id,
        program_id=program_id,
        project_id=project_id,
        status=status,
        search=search,
        limit=limit,
        offset=offset,
    ).results
