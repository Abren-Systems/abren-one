from dataclasses import dataclass

from django.db import transaction

from abren_one.modules.finance.domain.exceptions import (
    FinanceDomainError,
    FiscalPeriodNotClosedError,
)
from abren_one.modules.finance.domain.fiscal_calendar import resolve_period
from abren_one.modules.finance.models import FiscalPeriodClose
from abren_one.modules.organizations.public import get_organization
from abren_one.platform.audit.service import record_audit_event
from abren_one.platform.authorization import check_permission
from abren_one.platform.common.context import ExecutionContext


@dataclass(frozen=True)
class ReopenFiscalPeriodInput:
    context: ExecutionContext
    fiscal_year: str
    fiscal_period: int


@dataclass(frozen=True)
class ReopenFiscalPeriodResult:
    fiscal_year: str
    fiscal_period: int
    is_closed: bool


@transaction.atomic
def execute(data: ReopenFiscalPeriodInput) -> ReopenFiscalPeriodResult:
    """Reopen a closed monthly fiscal period, allowing postings into it again."""
    check_permission(data.context, "finance:periods:manage")

    if data.context.organization_id is None:
        raise FinanceDomainError("Organization context is required.")

    org = get_organization(organization_id=data.context.organization_id)
    if not org.is_active:
        raise FinanceDomainError("Cannot reopen a fiscal period for an inactive or suspended organization.")

    try:
        period = resolve_period(
            data.fiscal_year,
            data.fiscal_period,
            start_month=org.fiscal_year_start_month,
            start_day=org.fiscal_year_start_day,
        )
    except ValueError as exc:
        raise FinanceDomainError(str(exc)) from exc

    close = (
        FiscalPeriodClose.objects.select_for_update()
        .filter(
            organization_id=org.id,
            fiscal_year_label=period.fiscal_year_label,
            period_number=period.number,
        )
        .first()
    )
    if close is None:
        raise FiscalPeriodNotClosedError(
            f"Fiscal period {period.number} of {period.fiscal_year_label} is not closed."
        )

    close_id = close.id
    close.delete()

    record_audit_event(
        actor_type=data.context.actor_type.value,
        actor_id=data.context.actor_id,
        actor_role=data.context.actor_role,
        organization_id=org.id,
        action="finance.fiscal_period.reopened",
        target_type="finance.FiscalPeriodClose",
        target_id=close_id,
        correlation_id=data.context.correlation_id,
        metadata={
            "fiscal_year": period.fiscal_year_label,
            "fiscal_period": period.number,
        },
    )

    return ReopenFiscalPeriodResult(
        fiscal_year=period.fiscal_year_label,
        fiscal_period=period.number,
        is_closed=False,
    )
