from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.organizations.models import Membership
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class MemberSummaryResult:
    membership_id: UUID
    user_id: UUID
    username: str
    email: str
    role: str
    status: str
    is_active: bool


def execute_paginated(
    *,
    organization_id: UUID,
    role: str | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[MemberSummaryResult]:
    """List members belonging to the organization with offset pagination."""
    qs = Membership.objects.filter(organization_id=organization_id)
    if role is not None:
        qs = qs.filter(role=role)
    if status is not None:
        qs = qs.filter(status=status)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(user__username__icontains=term) | Q(user__email__icontains=term))
    total, memberships = paginate_queryset(
        qs.select_related("user").order_by("-created_at", "id"),
        limit=limit,
        offset=offset,
    )
    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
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
        ],
    )


def execute(
    *,
    organization_id: UUID,
    role: str | None = None,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[MemberSummaryResult]:
    """List all members belonging to the organization."""
    return execute_paginated(
        organization_id=organization_id,
        role=role,
        status=status,
        search=search,
        limit=limit,
        offset=offset,
    ).results
