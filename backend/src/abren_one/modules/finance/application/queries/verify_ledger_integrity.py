"""Runtime check of the general ledger's double-entry invariants (§6.2).

The standing ledger-invariant test suite asserts that every posted or reversed
journal entry balances and that the organisation's trial balance nets to zero.
This query promotes those same properties into something the application can run
against a live database — it backs the ``verify_ledger_integrity`` management
command.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal
from uuid import UUID

from django.db.models import Sum

from abren_one.modules.finance.application.queries.get_trial_balance import (
    execute as get_trial_balance,
)
from abren_one.modules.finance.domain.exceptions import FinanceDomainError
from abren_one.modules.finance.domain.value_objects import JournalEntryStatus
from abren_one.modules.finance.models import JournalLine
from abren_one.platform.common.context import ExecutionContext

_ZERO = Decimal("0.00")


@dataclass(frozen=True)
class LedgerViolation:
    """One way an organisation's general ledger fails its invariants."""

    kind: str
    detail: str


@dataclass(frozen=True)
class LedgerIntegrityReport:
    organization_id: UUID
    entries_checked: int
    is_healthy: bool
    violations: list[LedgerViolation]


def execute(context: ExecutionContext) -> LedgerIntegrityReport:
    """Verify that the organisation's general ledger is internally consistent."""
    if context.organization_id is None:
        raise FinanceDomainError("Organization context is required.")

    violations: list[LedgerViolation] = []
    entries_checked = 0

    entries = (
        JournalLine.objects.filter(
            journal_entry__organization_id=context.organization_id,
            journal_entry__status__in=[
                JournalEntryStatus.POSTED.value,
                JournalEntryStatus.REVERSED.value,
            ],
        )
        .values("journal_entry_id", "journal_entry__entry_number")
        .annotate(total_debits=Sum("debit"), total_credits=Sum("credit"))
        .order_by("journal_entry__entry_number")
    )

    for entry in entries:
        entries_checked += 1
        debits = entry["total_debits"] or _ZERO
        credits = entry["total_credits"] or _ZERO
        number = entry["journal_entry__entry_number"]
        if debits != credits:
            violations.append(
                LedgerViolation(kind="unbalanced_entry", detail=f"entry {number} debits {debits} != credits {credits}")
            )
        elif debits <= _ZERO:
            violations.append(LedgerViolation(kind="zero_amount_entry", detail=f"entry {number} has no amount"))

    trial_balance = get_trial_balance(context)
    if not trial_balance.is_balanced:
        violations.append(
            LedgerViolation(
                kind="trial_balance",
                detail=(
                    f"trial balance out of balance: debits {trial_balance.total_debits} "
                    f"!= credits {trial_balance.total_credits}"
                ),
            )
        )

    return LedgerIntegrityReport(
        organization_id=context.organization_id,
        entries_checked=entries_checked,
        is_healthy=not violations,
        violations=violations,
    )
