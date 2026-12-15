from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from uuid import UUID

from django.db.models import Q, Sum

from abren_one.modules.finance.domain.exceptions import FinanceDomainError
from abren_one.modules.finance.domain.fiscal_calendar import resolve_fiscal_period
from abren_one.modules.finance.models import JournalEntry
from abren_one.modules.organizations.public import get_organization
from abren_one.platform.common.context import ExecutionContext
from abren_one.platform.common.pagination import PaginatedResult


@dataclass(frozen=True)
class JournalEntrySummaryResult:
    id: UUID
    entry_number: str
    entry_date: date
    fiscal_year: str
    fiscal_period: int
    memo: str
    currency: str
    status: str
    total_amount: Decimal
    reversal_of_id: UUID | None


def execute_paginated(
    context: ExecutionContext,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> PaginatedResult[JournalEntrySummaryResult]:
    """List journal entries for the active organization with offset pagination."""
    if context.organization_id is None:
        raise FinanceDomainError("Organization context is required.")

    qs = JournalEntry.objects.filter(organization_id=context.organization_id)
    if status:
        qs = qs.filter(status=status)
    term = (search or "").strip()
    if term:
        qs = qs.filter(Q(entry_number__icontains=term) | Q(memo__icontains=term) | Q(source_document__icontains=term))

    total = qs.count()
    entries = qs.annotate(total_debits=Sum("lines__debit")).order_by("-entry_date", "-created_at", "id")[
        offset : offset + limit
    ]

    # Label each entry with its fiscal year/period from the organization's
    # configured fiscal calendar (see finance/domain/fiscal_calendar.py).
    org = get_organization(organization_id=context.organization_id)

    results: list[JournalEntrySummaryResult] = []
    for entry in entries:
        period = resolve_fiscal_period(
            entry.entry_date,
            start_month=org.fiscal_year_start_month,
            start_day=org.fiscal_year_start_day,
        )
        results.append(
            JournalEntrySummaryResult(
                id=entry.id,
                entry_number=entry.entry_number,
                entry_date=entry.entry_date,
                fiscal_year=period.fiscal_year_label,
                fiscal_period=period.number,
                memo=entry.memo,
                currency=entry.currency,
                status=entry.status,
                total_amount=entry.total_debits or Decimal("0.00"),  # type: ignore
                reversal_of_id=entry.reversal_of_id,
            )
        )

    return PaginatedResult(
        count=total,
        limit=limit,
        offset=offset,
        results=results,
    )


def execute(
    context: ExecutionContext,
    status: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[JournalEntrySummaryResult]:
    """List journal entries for the active organization (§6.2)."""
    return execute_paginated(
        context=context,
        status=status,
        search=search,
        limit=limit,
        offset=offset,
    ).results
