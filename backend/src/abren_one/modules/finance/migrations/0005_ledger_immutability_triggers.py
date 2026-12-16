"""Enforce journal immutability at the database level.

Mirrors the lifecycle rules already expressed in the model layer, so that a
posted or reversed entry (and every line beneath it) is frozen no matter how the
write reaches the database:

* ``journal_entry`` — a ``posted`` entry may only move to ``reversed``; a
  ``reversed`` entry is permanently frozen; neither may be deleted.
* ``journal_line`` — lines beneath a ``posted`` or ``reversed`` entry are frozen.

The triggers are PostgreSQL-specific and a no-op elsewhere, which is why this
guarantee is proven by the PostgreSQL lane rather than the default SQLite suite:

    uv run pytest -m "concurrency or postgres" --ds=config.settings.test_postgres
"""

from django.db import migrations

FORWARD = """
CREATE OR REPLACE FUNCTION finance_journal_entry_immutable()
RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.status IN ('posted', 'reversed') THEN
            RAISE EXCEPTION 'Posted or reversed journal entry % cannot be deleted', OLD.entry_number
                USING ERRCODE = 'restrict_violation';
        END IF;
        RETURN OLD;
    END IF;

    IF OLD.status = 'reversed' THEN
        RAISE EXCEPTION 'Reversed journal entry % is permanently immutable', OLD.entry_number
            USING ERRCODE = 'restrict_violation';
    END IF;
    IF OLD.status = 'posted' AND NEW.status <> 'reversed' THEN
        RAISE EXCEPTION 'Posted journal entry % cannot be modified', OLD.entry_number
            USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS finance_journal_entry_immutable ON finance_journal_entry;
CREATE TRIGGER finance_journal_entry_immutable
    BEFORE UPDATE OR DELETE ON finance_journal_entry
    FOR EACH ROW EXECUTE FUNCTION finance_journal_entry_immutable();

CREATE OR REPLACE FUNCTION finance_journal_line_immutable()
RETURNS trigger AS $$
DECLARE
    parent_status text;
BEGIN
    SELECT status INTO parent_status
    FROM finance_journal_entry
    WHERE id = COALESCE(NEW.journal_entry_id, OLD.journal_entry_id);

    IF parent_status IN ('posted', 'reversed') THEN
        RAISE EXCEPTION 'Journal lines of a posted or reversed entry are immutable (% blocked)', TG_OP
            USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS finance_journal_line_immutable ON finance_journal_line;
CREATE TRIGGER finance_journal_line_immutable
    BEFORE UPDATE OR DELETE ON finance_journal_line
    FOR EACH ROW EXECUTE FUNCTION finance_journal_line_immutable();
"""

REVERSE = """
DROP TRIGGER IF EXISTS finance_journal_line_immutable ON finance_journal_line;
DROP FUNCTION IF EXISTS finance_journal_line_immutable();
DROP TRIGGER IF EXISTS finance_journal_entry_immutable ON finance_journal_entry;
DROP FUNCTION IF EXISTS finance_journal_entry_immutable();
"""


def apply_triggers(apps, schema_editor) -> None:
    if schema_editor.connection.vendor != "postgresql":
        return
    # params=None mirrors Django's own RunSQL: the statement is sent verbatim,
    # so the literal ``%`` inside the RAISE messages is not read as a placeholder.
    schema_editor.execute(FORWARD, None)


def drop_triggers(apps, schema_editor) -> None:
    if schema_editor.connection.vendor != "postgresql":
        return
    schema_editor.execute(REVERSE, None)


class Migration(migrations.Migration):
    dependencies = [
        ("finance", "0004_fiscalperiodclose"),
    ]

    operations = [
        migrations.RunPython(apply_triggers, drop_triggers),
    ]
