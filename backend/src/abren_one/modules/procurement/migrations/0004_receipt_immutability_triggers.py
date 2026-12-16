"""Enforce goods receipt immutability at the database level.

A receipt note is the source document behind the stock ledger, so the same
provenance argument that freezes a donation applies here: the ledger entry is
frozen while the document that justifies it stays writable.

Two different lifecycles are encoded:

* ``goods_receipt_note`` — written once and never rewritten or deleted.
* ``goods_receipt_item`` — editable while it is being reconciled by the
  inspection step, then frozen the moment ``is_inspected`` becomes true. The
  ``WHEN (OLD.is_inspected)`` clause is what leaves room for the legitimate
  pre-inspection update, mirroring the inventory ledger's ``OLD.status =
  'posted'`` guard.

The triggers are PostgreSQL-specific and a no-op elsewhere, which is why this
guarantee is proven by the PostgreSQL lane rather than the default SQLite suite:

    uv run pytest -m "concurrency or postgres" --ds=config.settings.test_postgres
"""

from django.db import migrations

FORWARD = """
CREATE OR REPLACE FUNCTION procurement_goods_receipt_note_immutable()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Recorded goods receipts are immutable (% blocked)', TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS procurement_goods_receipt_note_immutable ON procurement_goods_receipt_note;
CREATE TRIGGER procurement_goods_receipt_note_immutable
    BEFORE UPDATE OR DELETE ON procurement_goods_receipt_note
    FOR EACH ROW EXECUTE FUNCTION procurement_goods_receipt_note_immutable();

CREATE OR REPLACE FUNCTION procurement_goods_receipt_item_immutable()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Inspected goods receipt items are immutable (% blocked)', TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS procurement_goods_receipt_item_immutable ON procurement_goods_receipt_item;
CREATE TRIGGER procurement_goods_receipt_item_immutable
    BEFORE UPDATE OR DELETE ON procurement_goods_receipt_item
    FOR EACH ROW WHEN (OLD.is_inspected)
    EXECUTE FUNCTION procurement_goods_receipt_item_immutable();
"""

REVERSE = """
DROP TRIGGER IF EXISTS procurement_goods_receipt_item_immutable ON procurement_goods_receipt_item;
DROP FUNCTION IF EXISTS procurement_goods_receipt_item_immutable();
DROP TRIGGER IF EXISTS procurement_goods_receipt_note_immutable ON procurement_goods_receipt_note;
DROP FUNCTION IF EXISTS procurement_goods_receipt_note_immutable();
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
        ("procurement", "0003_alter_purchaseorder_currency_and_more"),
    ]

    operations = [
        migrations.RunPython(apply_triggers, drop_triggers),
    ]
