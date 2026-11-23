from dataclasses import dataclass
from uuid import UUID

from abren_one.modules.programs.models import Program


@dataclass(frozen=True)
class ProgramSummaryResult:
    id: UUID
    organization_id: UUID
    name: str
    status: str
    is_active: bool


def execute(
    *,
    organization_id: UUID,
    status: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[ProgramSummaryResult]:
    """List all programs for the active organization."""
    qs = Program.objects.filter(organization_id=organization_id)
    if status is not None:
        qs = qs.filter(status=status)
    programs = qs.order_by("name")[offset : offset + limit]
    return [
        ProgramSummaryResult(
            id=p.id,
            organization_id=p.organization_id,
            name=p.name,
            status=p.status,
            is_active=p.is_active,
        )
        for p in programs
    ]
