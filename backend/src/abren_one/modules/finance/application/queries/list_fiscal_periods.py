from dataclasses import dataclass
from datetime import date

from django.utils import timezone

from abren_one.modules.finance.domain.exceptions import FinanceDomainError
from abren_one.modules.finance.domain.fiscal_calendar import (
    iter_fiscal_periods,
    resolve_fiscal_year,
)
from abren_one.modules.finance.models import FiscalPeriodClose
from abren_one.modules.organizations.public import get_organization
from abren_one.platform.common.context import ExecutionContext


@dataclass(frozen=True)
class FiscalPeriodSummaryResult:
    fiscal_year: str
    fiscal_period: int
    start_date: date
    end_date: date
    is_closed: bool


def execute(
    context: ExecutionContext,
    reference_date: date | None = None,
) -> list[FiscalPeriodSummaryResult]:
    """List the 12 fiscal periods of the fiscal year containing ``reference_date``.

    Each period reports its date range and whether it is currently closed.
    """
    if context.organization_id is None:
        raise FinanceDomainError("Organization context is required.")

    org = get_organization(organization_id=context.organization_id)
    on_date = reference_date or timezone.localdate()
    fiscal_year = resolve_fiscal_year(
        on_date,
        start_month=org.fiscal_year_start_month,
        start_day=org.fiscal_year_start_day,
    )

    closed_periods = set(
        FiscalPeriodClose.objects.filter(
            organization_id=org.id,
            fiscal_year_label=fiscal_year.label,
        ).values_list("period_number", flat=True)
    )

    return [
        FiscalPeriodSummaryResult(
            fiscal_year=period.fiscal_year_label,
            fiscal_period=period.number,
            start_date=period.start,
            end_date=period.end,
            is_closed=period.number in closed_periods,
        )
        for period in iter_fiscal_periods(fiscal_year)
    ]
