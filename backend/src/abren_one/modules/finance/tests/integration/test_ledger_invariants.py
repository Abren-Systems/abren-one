"""Standing invariants for the general ledger (the financial system of record).

Double-entry bookkeeping is a hard invariant, not a convention: for every
journal entry the debits must equal the credits, and therefore the whole
organisation's ledger must always be in balance. These properties are asserted
here as a standing suite so that a regression in any finance command fails fast.

The journal is immutable once posted, and the database-level triggers that
enforce that are PostgreSQL-only; those checks carry the ``postgres`` marker and
are skipped on SQLite:

    uv run pytest -m postgres --ds=config.settings.test_postgres

The same invariants are exposed at runtime by the ``verify_ledger_integrity``
management command, which is exercised here too.

"""

from __future__ import annotations

import uuid
from datetime import date
from decimal import Decimal
from io import StringIO
from uuid import UUID

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import IntegrityError, connection, transaction
from django.db.models import Sum

from abren_one.modules.finance.domain.exceptions import ImmutableJournalEntryError
from abren_one.modules.finance.domain.value_objects import JournalEntryStatus
from abren_one.modules.finance.models import JournalEntry, JournalLine
from abren_one.modules.finance.public import (
    CreateGLAccountInput,
    CreateJournalEntryInput,
    GLAccountType,
    JournalLineInput,
    ReverseJournalEntryInput,
    create_gl_account,
    create_journal_entry,
    get_trial_balance,
    reverse_journal_entry,
)
from abren_one.modules.organizations.public import (
    CreateOrganizationInput,
    create_organization,
)
from abren_one.platform.common.context import ActorType, ExecutionContext

pytestmark = pytest.mark.django_db

requires_postgres = pytest.mark.skipif(
    connection.vendor != "postgresql",
    reason="Database-level immutability triggers are PostgreSQL-only; run with --ds=config.settings.test_postgres.",
)


@pytest.fixture
def finance_org() -> tuple[UUID, ExecutionContext, UUID, UUID]:
    """An organisation with a cash account and a revenue account."""
    init_ctx = ExecutionContext(
        actor_type=ActorType.SYSTEM,
        actor_id=None,
        organization_id=None,
        correlation_id=uuid.uuid4(),
    )
    org_id = create_organization(
        CreateOrganizationInput(
            context=init_ctx,
            name="Ledger Invariants Org",
            slug=f"finance-inv-{uuid.uuid4().hex[:8]}",
        )
    ).organization_id

    ctx = ExecutionContext(
        actor_type=ActorType.USER,
        actor_id=uuid.uuid4(),
        organization_id=org_id,
        actor_role="admin",
        correlation_id=uuid.uuid4(),
    )

    cash_id = create_gl_account(
        CreateGLAccountInput(context=ctx, code="1010", name="Cash", account_type=GLAccountType.ASSET.value)
    ).account_id
    revenue_id = create_gl_account(
        CreateGLAccountInput(context=ctx, code="4010", name="Revenue", account_type=GLAccountType.REVENUE.value)
    ).account_id

    return org_id, ctx, cash_id, revenue_id


def _post_entry(ctx: ExecutionContext, cash_id: UUID, revenue_id: UUID, amount: Decimal):
    created = create_journal_entry(
        CreateJournalEntryInput(
            context=ctx,
            entry_date=date(2026, 3, 1),
            memo="Invariant probe",
            lines=[
                JournalLineInput(account_id=cash_id, debit=amount),
                JournalLineInput(account_id=revenue_id, credit=amount),
            ],
            post_immediately=True,
        )
    )
    return created


def _assert_journal_balanced(org_id: UUID) -> None:
    """Every entry balances, and the whole ledger nets to zero."""
    per_entry = (
        JournalLine.objects.filter(journal_entry__organization_id=org_id)
        .values("journal_entry_id")
        .annotate(total_debits=Sum("debit"), total_credits=Sum("credit"))
    )
    entries_seen = 0
    for row in per_entry:
        entries_seen += 1
        assert row["total_debits"] == row["total_credits"], f"unbalanced entry {row['journal_entry_id']}"
        assert row["total_debits"] > 0, f"zero-amount entry {row['journal_entry_id']}"
    assert entries_seen > 0, "no journal lines found; the invariant was not exercised"

    totals = JournalLine.objects.filter(journal_entry__organization_id=org_id).aggregate(
        total_debits=Sum("debit"), total_credits=Sum("credit")
    )
    assert (totals["total_debits"] or Decimal("0.00")) == (totals["total_credits"] or Decimal("0.00"))


def test_every_journal_entry_is_balanced_across_its_lifecycle(
    finance_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """Draft, posted, and reversed entries all remain balanced."""
    org_id, ctx, cash_id, revenue_id = finance_org

    create_journal_entry(
        CreateJournalEntryInput(
            context=ctx,
            entry_date=date(2026, 3, 1),
            memo="Draft entry",
            lines=[
                JournalLineInput(account_id=cash_id, debit=Decimal("100.00")),
                JournalLineInput(account_id=revenue_id, credit=Decimal("100.00")),
            ],
        )
    )
    posted = _post_entry(ctx, cash_id, revenue_id, Decimal("250.00"))
    reverse_journal_entry(
        ReverseJournalEntryInput(context=ctx, journal_entry_id=posted.journal_entry_id, reason="Invariant probe")
    )

    _assert_journal_balanced(org_id)


def test_org_wide_trial_balance_is_balanced(
    finance_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """The trial balance query agrees that the posted ledger is in balance."""
    org_id, ctx, cash_id, revenue_id = finance_org
    _post_entry(ctx, cash_id, revenue_id, Decimal("400.00"))

    _assert_journal_balanced(org_id)
    assert get_trial_balance(ctx).is_balanced is True


def test_bulk_orm_mutation_of_the_journal_is_rejected(
    finance_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """The bulk ORM paths cannot rewrite posted journal rows."""
    org_id, ctx, cash_id, revenue_id = finance_org
    posted = _post_entry(ctx, cash_id, revenue_id, Decimal("60.00"))
    line = JournalLine.objects.filter(journal_entry_id=posted.journal_entry_id).exclude(debit=Decimal("0.00")).first()
    assert line is not None

    with pytest.raises(ImmutableJournalEntryError):
        JournalEntry.objects.filter(id=posted.journal_entry_id).update(memo="tampered")

    with pytest.raises(ImmutableJournalEntryError):
        JournalLine.objects.filter(journal_entry_id=posted.journal_entry_id).update(debit=Decimal("1.00"))

    with pytest.raises(ImmutableJournalEntryError):
        JournalLine.objects.bulk_update([line], fields=["debit"])

    line.refresh_from_db()
    assert line.debit == Decimal("60.00")


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_blocks_raw_sql_rewrites(
    finance_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """Raw SQL against a posted entry or its lines is rejected by the database."""
    org_id, ctx, cash_id, revenue_id = finance_org
    posted = _post_entry(ctx, cash_id, revenue_id, Decimal("75.00"))
    entry_id = posted.journal_entry_id

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("UPDATE finance_journal_entry SET memo = 'tampered' WHERE id = %s", [entry_id])

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("UPDATE finance_journal_entry SET status = 'draft' WHERE id = %s", [entry_id])

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM finance_journal_entry WHERE id = %s", [entry_id])

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("UPDATE finance_journal_line SET debit = 1 WHERE journal_entry_id = %s", [entry_id])

    assert JournalEntry.objects.get(id=entry_id).status == JournalEntryStatus.POSTED.value


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_allows_the_posted_to_reversed_transition(
    finance_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """The trigger must not over-block: reversing a posted entry is legal."""
    org_id, ctx, cash_id, revenue_id = finance_org
    posted = _post_entry(ctx, cash_id, revenue_id, Decimal("90.00"))

    reverse_journal_entry(
        ReverseJournalEntryInput(context=ctx, journal_entry_id=posted.journal_entry_id, reason="Legitimate reversal")
    )

    assert JournalEntry.objects.get(id=posted.journal_entry_id).status == JournalEntryStatus.REVERSED.value


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_freezes_a_reversed_entry(
    finance_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """A reversed entry is permanently immutable: it may be neither rewritten nor deleted."""
    org_id, ctx, cash_id, revenue_id = finance_org
    posted = _post_entry(ctx, cash_id, revenue_id, Decimal("80.00"))
    reverse_journal_entry(
        ReverseJournalEntryInput(context=ctx, journal_entry_id=posted.journal_entry_id, reason="Reverse to freeze")
    )
    entry_id = posted.journal_entry_id

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("UPDATE finance_journal_entry SET memo = 'tampered' WHERE id = %s", [entry_id])

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM finance_journal_entry WHERE id = %s", [entry_id])

    entry = JournalEntry.objects.get(id=entry_id)
    assert entry.status == JournalEntryStatus.REVERSED.value
    assert entry.memo == "Invariant probe"


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_blocks_deleting_a_line_under_a_posted_entry(
    finance_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """The line guard covers deletion, not just rewriting (the raw-SQL bypass path)."""
    org_id, ctx, cash_id, revenue_id = finance_org
    posted = _post_entry(ctx, cash_id, revenue_id, Decimal("70.00"))
    entry_id = posted.journal_entry_id

    with pytest.raises(IntegrityError), transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM finance_journal_line WHERE journal_entry_id = %s", [entry_id])

    assert JournalLine.objects.filter(journal_entry_id=entry_id).count() == 2


@pytest.mark.postgres
@requires_postgres
def test_database_trigger_leaves_a_draft_entry_writable(
    finance_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """The triggers must not over-block: a draft entry and its lines stay mutable."""
    org_id, ctx, cash_id, revenue_id = finance_org
    entry = JournalEntry.objects.create(
        organization_id=org_id,
        entry_number=f"DRAFT-{uuid.uuid4().hex[:6]}",
        entry_date=date(2026, 3, 1),
        status=JournalEntryStatus.DRAFT.value,
    )
    JournalLine.objects.create(journal_entry=entry, account_id=cash_id, debit=Decimal("10.00"))
    JournalLine.objects.create(journal_entry=entry, account_id=revenue_id, credit=Decimal("10.00"))
    debit_line = JournalLine.objects.get(journal_entry=entry, account_id=cash_id)

    with transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("UPDATE finance_journal_entry SET memo = 'reconciling' WHERE id = %s", [entry.id])

    with transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("UPDATE finance_journal_line SET debit = 12 WHERE id = %s", [debit_line.id])

    assert JournalEntry.objects.get(id=entry.id).memo == "reconciling"
    assert JournalLine.objects.get(id=debit_line.id).debit == Decimal("12.00")

    with transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM finance_journal_line WHERE journal_entry_id = %s", [entry.id])

    with transaction.atomic(), connection.cursor() as cursor:
        cursor.execute("DELETE FROM finance_journal_entry WHERE id = %s", [entry.id])

    assert not JournalEntry.objects.filter(id=entry.id).exists()


def test_verify_ledger_integrity_command_confirms_a_balanced_ledger(
    finance_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """The runtime command reproduces the standing invariants on clean data."""
    org_id, ctx, cash_id, revenue_id = finance_org
    _post_entry(ctx, cash_id, revenue_id, Decimal("120.00"))

    out = StringIO()
    call_command("verify_ledger_integrity", organization=str(org_id), stdout=out)

    assert "OK" in out.getvalue()


def test_verify_ledger_integrity_command_fails_on_an_unbalanced_ledger(
    finance_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """A posted entry that does not balance makes the command exit non-zero."""
    org_id, ctx, cash_id, revenue_id = finance_org
    _post_entry(ctx, cash_id, revenue_id, Decimal("50.00"))

    broken = JournalEntry.objects.create(
        organization_id=org_id,
        entry_number="BROKEN-1",
        entry_date=date(2026, 3, 2),
        status=JournalEntryStatus.POSTED.value,
    )
    JournalLine.objects.create(journal_entry=broken, account_id=cash_id, debit=Decimal("10.00"))

    err = StringIO()
    with pytest.raises(CommandError):
        call_command("verify_ledger_integrity", organization=str(org_id), stdout=StringIO(), stderr=err)

    assert "unbalanced_entry" in err.getvalue()


def test_verify_ledger_integrity_command_edge_cases_and_line_str(
    finance_org: tuple[UUID, ExecutionContext, UUID, UUID],
) -> None:
    """Covers no-activity default scan, invalid --organization UUID, and JournalLine __str__/delete."""
    # Empty ledger (no --organization filter)
    out = StringIO()
    call_command("verify_ledger_integrity", stdout=out)
    assert "nothing to verify" in out.getvalue()

    # Invalid UUID
    with pytest.raises(CommandError, match="must be a UUID"):
        call_command("verify_ledger_integrity", organization="not-a-uuid")

    # JournalLine __str__ (debit & credit) and delete guard on posted entry + delete allowed on draft
    org_id, ctx, cash_id, revenue_id = finance_org
    posted = _post_entry(ctx, cash_id, revenue_id, Decimal("15.00"))
    debit_line = JournalLine.objects.get(journal_entry_id=posted.journal_entry_id, debit__gt=0)
    credit_line = JournalLine.objects.get(journal_entry_id=posted.journal_entry_id, credit__gt=0)
    assert str(debit_line).startswith("DR ")
    assert str(credit_line).startswith("CR ")
    with pytest.raises(ImmutableJournalEntryError):
        debit_line.delete()

    # Default scan now finds the posted org
    scan_out = StringIO()
    call_command("verify_ledger_integrity", stdout=scan_out)
    assert "OK" in scan_out.getvalue()

    # Draft journal line can be deleted directly
    draft = JournalEntry.objects.create(
        organization_id=org_id,
        entry_number=f"DRAFT-DEL-{uuid.uuid4().hex[:6]}",
        entry_date=date(2026, 3, 2),
        status=JournalEntryStatus.DRAFT.value,
    )
    draft_line = JournalLine.objects.create(journal_entry=draft, account_id=cash_id, debit=Decimal("5.00"))
    draft_line.delete()
    assert not JournalLine.objects.filter(id=draft_line.id).exists()
