"""Standing invariants for the audit trail (an append-only record, §8.4).

Every audit event is written once and never altered. The model layer refuses
single-row rewrites and the ``ImmutableRecordMixin`` refuses the bulk ORM paths;
the PostgreSQL trigger that closes the final gap — raw SQL — is PostgreSQL-only,
so that check carries the ``postgres`` marker and is skipped on SQLite:

    uv run pytest -m "concurrency or postgres" --ds=config.settings.test_postgres
"""

from __future__ import annotations

import uuid

import pytest
from django.core.exceptions import PermissionDenied
from django.db import IntegrityError, connection, transaction

from abren_one.platform.audit.models import AuditEvent
from abren_one.platform.audit.service import record_audit_event

pytestmark = pytest.mark.django_db

requires_postgres = pytest.mark.skipif(
    connection.vendor != "postgresql",
    reason="Database-level immutability triggers are PostgreSQL-only; run with --ds=config.settings.test_postgres.",
)


def _record() -> AuditEvent:
    return record_audit_event(
        actor_type="user",
        actor_id=uuid.uuid4(),
        organization_id=uuid.uuid4(),
        action="organization.created",
        target_type="organizations.Organization",
        target_id=uuid.uuid4(),
        correlation_id=uuid.uuid4(),
    )


def test_bulk_orm_mutation_of_the_audit_log_is_rejected() -> None:
    """The bulk ORM paths cannot rewrite or erase persisted audit events."""
    event = _record()

    with pytest.raises(PermissionDenied, match="immutable and cannot be updated"):
        AuditEvent.objects.filter(id=event.id).update(action="tampered.action")

    with pytest.raises(PermissionDenied, match="immutable and cannot be deleted"):
        AuditEvent.objects.all().delete()

    assert AuditEvent.objects.get(id=event.id).action == "organization.created"


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_blocks_raw_sql_rewrites() -> None:
    """Raw SQL against a persisted audit event is rejected by the database."""
    event = _record()
    event_id = event.id

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("UPDATE audit_event SET action = 'tampered.action' WHERE id = %s", [event_id])

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM audit_event WHERE id = %s", [event_id])

    assert AuditEvent.objects.get(id=event_id).action == "organization.created"
