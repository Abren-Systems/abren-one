"""Shared fiscal-period guard used by posting paths in the Finance module.

Posting is only permitted into an *open* fiscal period. Any command that makes a
journal entry affect the ledger (post, create-and-post, reverse) must call
:func:`ensure_period_open` for the entry's date before writing.
"""

from __future__ import annotations

from datetime import date

from abren_one.modules.finance.domain.fiscal_calendar import resolve_fiscal_period
from abren_one.modules.finance.domain.policies import validate_period_open
from abren_one.modules.finance.models import FiscalPeriodClose
from abren_one.modules.organizations.public import GetOrganizationResult


def ensure_period_open(*, organization: GetOrganizationResult, on_date: date) -> None:
    """Raise ``FiscalPeriodClosedError`` if ``on_date`` falls in a closed period."""
    period = resolve_fiscal_period(
        on_date,
        start_month=organization.fiscal_year_start_month,
        start_day=organization.fiscal_year_start_day,
    )
    is_closed = FiscalPeriodClose.objects.filter(
        organization_id=organization.id,
        fiscal_year_label=period.fiscal_year_label,
        period_number=period.number,
    ).exists()
    validate_period_open(period, is_closed=is_closed)
