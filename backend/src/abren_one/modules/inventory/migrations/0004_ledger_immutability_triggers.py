"""Enforce append-only immutability of the inventory ledger at the database level.

The model layer is the first line of defence (``save()``/``delete()`` overrides
plus the ``ImmutableRecordMixin`` bulk guard), but ORM guards only bind code that
goes through the ORM. The stock ledger is the system of record, so the database
itself must refuse to rewrite history — whether the statement comes from raw SQL,
a psql session, or a future script.

The triggers are PostgreSQL-specific and a no-op elsewhere, which is why this
guarantee is proven by the PostgreSQL lane rather than the default SQLite suite:

    uv run pytest -m "concurrency or postgres" --ds=config.settings.test_postgres
"""

from django.db import migrations

FORWARD = """
CREATE OR REPLACE FUNCTION inventory_ledger_entry_immutable()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Posted stock ledger entries are immutable (% blocked)', TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS inventory_ledger_entry_immutable ON inventory_stock_ledger_entry;
CREATE TRIGGER inventory_ledger_entry_immutable
    BEFORE UPDATE OR DELETE ON inventory_stock_ledger_entry
    FOR EACH ROW EXECUTE FUNCTION inventory_ledger_entry_immutable();

CREATE OR REPLACE FUNCTION inventory_stock_transaction_immutable()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Posted stock transactions are immutable (% blocked)', TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS inventory_stock_transaction_immutable ON inventory_stock_transaction;
CREATE TRIGGER inventory_stock_transaction_immutable
    BEFORE UPDATE OR DELETE ON inventory_stock_transaction
    FOR EACH ROW WHEN (OLD.status = 'posted')
    EXECUTE FUNCTION inventory_stock_transaction_immutable();
"""

REVERSE = """
DROP TRIGGER IF EXISTS inventory_stock_transaction_immutable ON inventory_stock_transaction;
DROP FUNCTION IF EXISTS inventory_stock_transaction_immutable();
DROP TRIGGER IF EXISTS inventory_ledger_entry_immutable ON inventory_stock_ledger_entry;
DROP FUNCTION IF EXISTS inventory_ledger_entry_immutable();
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
        ("inventory", "0003_procurement_grn_integration"),
    ]

    operations = [
        migrations.RunPython(apply_triggers, drop_triggers),
    ]
