"""Enforce audit-trail immutability at the database level.

The audit trail is append-only by contract (§8.4): an event may be inserted but
never rewritten or removed. The model layer already refuses both through the
``save()``/``delete()`` overrides and the ``ImmutableRecordMixin`` bulk guard,
but those only bind code that goes through the ORM. The trigger makes the
database itself the last line of defence, so history cannot be altered by raw
SQL, a psql session, or a future script.

The trigger is PostgreSQL-specific and a no-op elsewhere, which is why this
guarantee is proven by the PostgreSQL lane rather than the default SQLite suite:

    uv run pytest -m "concurrency or postgres" --ds=config.settings.test_postgres
"""

from django.db import migrations

FORWARD = """
CREATE OR REPLACE FUNCTION audit_event_immutable()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Audit events are immutable (% blocked)', TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_event_immutable ON audit_event;
CREATE TRIGGER audit_event_immutable
    BEFORE UPDATE OR DELETE ON audit_event
    FOR EACH ROW EXECUTE FUNCTION audit_event_immutable();
"""

REVERSE = """
DROP TRIGGER IF EXISTS audit_event_immutable ON audit_event;
DROP FUNCTION IF EXISTS audit_event_immutable();
"""


def apply_triggers(apps, schema_editor) -> None:
    if schema_editor.connection.vendor != "postgresql":
        return
    # params=None mirrors Django's own RunSQL: the statement is sent verbatim,
    # so the literal ``%`` inside the RAISE message is not read as a placeholder.
    schema_editor.execute(FORWARD, None)


def drop_triggers(apps, schema_editor) -> None:
    if schema_editor.connection.vendor != "postgresql":
        return
    schema_editor.execute(REVERSE, None)


class Migration(migrations.Migration):
    dependencies = [
        ("audit", "0002_auditevent_actor_role"),
    ]

    operations = [
        migrations.RunPython(apply_triggers, drop_triggers),
    ]
