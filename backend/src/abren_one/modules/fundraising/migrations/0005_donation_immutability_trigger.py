"""Enforce donation immutability at the database level.

A donation is the source document behind a frozen general-ledger entry, but the
ledger's own guards cannot protect it: the entry is frozen while the document
that justifies it stays writable, so a donation edited after posting silently
desynchronises the ledger from its evidence. Freezing the document closes that
provenance gap — corrections are recorded as new documents, never as edits.

The model layer is the first line of defence (``save()``/``delete()`` overrides
plus the ``ImmutableRecordMixin`` bulk guard), but ORM guards only bind code that
goes through the ORM. The trigger is PostgreSQL-specific and a no-op elsewhere,
which is why this guarantee is proven by the PostgreSQL lane rather than the
default SQLite suite:

    uv run pytest -m "concurrency or postgres" --ds=config.settings.test_postgres
"""

from django.db import migrations

FORWARD = """
CREATE OR REPLACE FUNCTION fundraising_donation_immutable()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Recorded donations are immutable (% blocked)', TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS fundraising_donation_immutable ON fundraising_donations;
CREATE TRIGGER fundraising_donation_immutable
    BEFORE UPDATE OR DELETE ON fundraising_donations
    FOR EACH ROW EXECUTE FUNCTION fundraising_donation_immutable();
"""

REVERSE = """
DROP TRIGGER IF EXISTS fundraising_donation_immutable ON fundraising_donations;
DROP FUNCTION IF EXISTS fundraising_donation_immutable();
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
        ("fundraising", "0004_alter_donation_currency_alter_grant_currency"),
    ]

    operations = [
        migrations.RunPython(apply_triggers, drop_triggers),
    ]
