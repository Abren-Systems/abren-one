from dataclasses import dataclass
from uuid import UUID

from django.db.models import Q

from abren_one.modules.organizations.models import Membership
from abren_one.platform.authorization import get_permissions_for_role
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class UserOrganizationResult:
    organization_id: UUID
    name: str
    slug: str
    role: str
    status: str
    is_active: bool
    permissions: list[str]
    base_currency: str


def execute_paginated(
    *,
    user_id: UUID,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[UserOrganizationResult]:
    """List organizations a user has active membership in with offset pagination."""
    qs = Membership.objects.filter(user_id=user_id, status="active")
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(organization__name__icontains=term) | Q(organization__slug__icontains=term))
    total, memberships = paginate_queryset(
        qs.select_related("organization").order_by("organization__name", "id"),
        limit=limit,
        offset=offset,
    )
    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            UserOrganizationResult(
                organization_id=m.organization.id,
                name=m.organization.name,
                slug=m.organization.slug,
                role=m.role,
                status=m.status,
                is_active=m.organization.is_active,
                permissions=get_permissions_for_role(m.role),
                base_currency=m.organization.base_currency,
            )
            for m in memberships
        ],
    )


def execute(
    *,
    user_id: UUID,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[UserOrganizationResult]:
    """List all organizations that a user has active membership in."""
    return execute_paginated(user_id=user_id, search=search, limit=limit, offset=offset).results
