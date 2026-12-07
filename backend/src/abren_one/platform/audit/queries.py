from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID

from django.contrib.auth import get_user_model
from django.db.models import Q

from abren_one.platform.audit.models import AuditEvent
from abren_one.platform.common.pagination import PaginatedResult, paginate_queryset


@dataclass(frozen=True)
class AuditEventResult:
    """Read-model projection for a single immutable tenant audit event."""

    id: UUID
    actor_type: str
    actor_id: UUID | None
    actor_username: str | None
    actor_role: str | None
    organization_id: UUID | None
    action: str
    target_type: str
    target_id: UUID
    timestamp: datetime
    correlation_id: UUID
    outcome: str
    metadata: dict[str, Any]


def list_audit_events_paginated(
    *,
    organization_id: UUID,
    outcome: str | None = None,
    action: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[AuditEventResult]:
    """List immutable audit events scoped to an organization with offset pagination."""
    qs = AuditEvent.objects.filter(organization_id=organization_id)
    if outcome:
        qs = qs.filter(outcome=outcome)
    if action:
        qs = qs.filter(action__startswith=action)

    term = (search or "").strip()
    user_model = get_user_model()
    if term:
        matching_user_ids = list(user_model.objects.filter(username__icontains=term).values_list("id", flat=True))
        query = Q(action__icontains=term) | Q(target_type__icontains=term) | Q(actor_role__icontains=term)
        if matching_user_ids:
            query |= Q(actor_id__in=matching_user_ids)
        qs = qs.filter(query)

    total, events = paginate_queryset(
        qs.order_by("-timestamp", "-id"),
        limit=limit,
        offset=offset,
    )

    actor_ids = {ev.actor_id for ev in events if ev.actor_id is not None}
    usernames: dict[UUID, str] = {}
    if actor_ids:
        usernames = dict(user_model.objects.filter(id__in=actor_ids).values_list("id", "username"))

    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=[
            AuditEventResult(
                id=ev.id,
                actor_type=ev.actor_type,
                actor_id=ev.actor_id,
                actor_username=usernames.get(ev.actor_id) if ev.actor_id is not None else None,
                actor_role=ev.actor_role,
                organization_id=ev.organization_id,
                action=ev.action,
                target_type=ev.target_type,
                target_id=ev.target_id,
                timestamp=ev.timestamp,
                correlation_id=ev.correlation_id,
                outcome=ev.outcome,
                metadata=ev.metadata,
            )
            for ev in events
        ],
    )
