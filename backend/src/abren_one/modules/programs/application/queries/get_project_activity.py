from dataclasses import dataclass
from datetime import date
from uuid import UUID

from abren_one.modules.programs.domain.exceptions import ProjectActivityNotFoundError
from abren_one.modules.programs.models import ProjectActivity


@dataclass(frozen=True)
class GetProjectActivityResult:
    id: UUID
    organization_id: UUID
    project_id: UUID
    name: str
    status: str
    due_date: date | None


def execute(*, organization_id: UUID, activity_id: UUID) -> GetProjectActivityResult:
    """Retrieve an activity by ID within the active organization."""
    try:
        activity = ProjectActivity.objects.get(id=activity_id, organization_id=organization_id)
    except ProjectActivity.DoesNotExist as exc:
        raise ProjectActivityNotFoundError(f"Activity {activity_id} not found.") from exc

    return GetProjectActivityResult(
        id=activity.id,
        organization_id=activity.organization_id,
        project_id=activity.project_id,
        name=activity.name,
        status=activity.status,
        due_date=activity.due_date,
    )
