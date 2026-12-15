from dataclasses import dataclass
from datetime import date
from uuid import UUID

from django.db import transaction

from abren_one.modules.programs.domain.exceptions import (
    InvalidProjectActivityTransitionError,
    ProgramError,
    ProjectActivityNotFoundError,
)
from abren_one.modules.programs.domain.policies import can_transition_project_activity_status
from abren_one.modules.programs.domain.value_objects import ProjectActivityStatus
from abren_one.modules.programs.models import ProjectActivity
from abren_one.platform.audit.service import record_audit_event
from abren_one.platform.authorization import check_permission
from abren_one.platform.common.context import ExecutionContext


@dataclass(frozen=True)
class UpdateProjectActivityInput:
    context: ExecutionContext
    activity_id: UUID
    name: str | None = None
    status: str | None = None
    due_date: date | None = None


@dataclass(frozen=True)
class UpdateProjectActivityResult:
    activity_id: UUID
    status: str


@transaction.atomic
def execute(data: UpdateProjectActivityInput) -> UpdateProjectActivityResult:
    """Update activity details or transition its status (§6.2)."""
    check_permission(data.context, "activities:manage")

    if data.context.organization_id is None:
        raise ProgramError("Organization context is required.")

    try:
        activity = ProjectActivity.objects.select_for_update().get(
            id=data.activity_id,
            organization_id=data.context.organization_id,
        )
    except ProjectActivity.DoesNotExist as exc:
        raise ProjectActivityNotFoundError(f"Activity {data.activity_id} not found.") from exc

    if data.status is not None and data.status != activity.status:
        try:
            target_status = ProjectActivityStatus(data.status)
        except ValueError as exc:
            raise ProgramError(f"Invalid activity status: '{data.status}'.") from exc

        current_status = ProjectActivityStatus(activity.status)
        if not can_transition_project_activity_status(current_status, target_status):
            raise InvalidProjectActivityTransitionError(
                f"Cannot transition activity from '{activity.status}' to '{data.status}'."
            )
        activity.status = target_status.value

    if data.name is not None:
        activity.name = data.name

    if data.due_date is not None:
        activity.due_date = data.due_date

    activity.save()

    record_audit_event(
        actor_type=data.context.actor_type.value,
        actor_id=data.context.actor_id,
        organization_id=data.context.organization_id,
        action="project_activity.updated",
        target_type="programs.ProjectActivity",
        target_id=activity.id,
        correlation_id=data.context.correlation_id,
        outcome="success",
        metadata={"name": activity.name, "status": activity.status},
    )

    return UpdateProjectActivityResult(activity_id=activity.id, status=activity.status)
