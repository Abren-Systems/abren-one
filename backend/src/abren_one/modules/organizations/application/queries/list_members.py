from dataclasses import dataclass
from uuid import UUID

from abren_one.modules.organizations.models import Membership


@dataclass(frozen=True)
class MemberSummaryResult:
    membership_id: UUID
    user_id: UUID
    username: str
    email: str
    role: str
    status: str
    is_active: bool


def execute(
    *,
    organization_id: UUID,
    role: str | None = None,
    status: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[MemberSummaryResult]:
    """List all members belonging to the organization."""
    qs = Membership.objects.filter(organization_id=organization_id)
    if role is not None:
        qs = qs.filter(role=role)
    if status is not None:
        qs = qs.filter(status=status)
    memberships = qs.select_related("user").order_by("-created_at")[offset : offset + limit]
    return [
        MemberSummaryResult(
            membership_id=m.id,
            user_id=m.user.id,
            username=m.user.username,
            email=m.user.email,
            role=m.role,
            status=m.status,
            is_active=m.is_active,
        )
        for m in memberships
    ]
