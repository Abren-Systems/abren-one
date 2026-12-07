from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.programs.models import Program
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class ProgramSummaryResult:
    id: UUID
    organization_id: UUID
    name: str
    status: str
    is_active: bool


def execute_paginated(
    *,
    organization_id: UUID,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[ProgramSummaryResult]:
    """List programs for the active organization with offset pagination."""
    qs = Program.objects.filter(organization_id=organization_id)
    if status is not None:
        qs = qs.filter(status=status)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(name__icontains=term) | Q(description__icontains=term))
    total, programs = paginate_queryset(qs.order_by("name", "id"), limit=limit, offset=offset)
    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            ProgramSummaryResult(
                id=p.id,
                organization_id=p.organization_id,
                name=p.name,
                status=p.status,
                is_active=p.is_active,
            )
            for p in programs
        ],
    )


def execute(
    *,
    organization_id: UUID,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[ProgramSummaryResult]:
    """List all programs for the active organization."""
    return execute_paginated(
        organization_id=organization_id,
        status=status,
        search=search,
        limit=limit,
        offset=offset,
    ).results
