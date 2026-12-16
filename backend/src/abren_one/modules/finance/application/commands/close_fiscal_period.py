from dataclasses import dataclass

from django.db import transaction

from abren_one.modules.finance.domain.exceptions import (
    FinanceDomainError,
    FiscalPeriodClosedError,
)
from abren_one.modules.finance.domain.fiscal_calendar import resolve_period
from abren_one.modules.finance.models import FiscalPeriodClose
from abren_one.modules.organizations.public import get_organization
from abren_one.platform.audit.service import record_audit_event
from abren_one.platform.authorization import check_permission
from abren_one.platform.common.context import ExecutionContext


@dataclass(frozen=True)
class CloseFiscalPeriodInput:
    context: ExecutionContext
    fiscal_year: str
    fiscal_period: int


@dataclass(frozen=True)
class CloseFiscalPeriodResult:
    fiscal_year: str
    fiscal_period: int
    is_closed: bool


@transaction.atomic
def execute(data: CloseFiscalPeriodInput) -> CloseFiscalPeriodResult:
    """Close a monthly fiscal period, locking it against new postings."""
    check_permission(data.context, "finance:periods:manage")

    if data.context.organization_id is None:
        raise FinanceDomainError("Organization context is required.")

    org = get_organization(organization_id=data.context.organization_id)
    if not org.is_active:
        raise FinanceDomainError("Cannot close a fiscal period for an inactive or suspended organization.")

    try:
        period = resolve_period(
            data.fiscal_year,
            data.fiscal_period,
            start_month=org.fiscal_year_start_month,
            start_day=org.fiscal_year_start_day,
        )
    except ValueError as exc:
        raise FinanceDomainError(str(exc)) from exc

    already_closed = (
        FiscalPeriodClose.objects.select_for_update()
        .filter(
            organization_id=org.id,
            fiscal_year_label=period.fiscal_year_label,
            period_number=period.number,
        )
        .exists()
    )
    if already_closed:
        raise FiscalPeriodClosedError(
            f"Fiscal period {period.number} of {period.fiscal_year_label} is already closed."
        )

    close = FiscalPeriodClose.objects.create(
        organization_id=org.id,
        fiscal_year_label=period.fiscal_year_label,
        period_number=period.number,
        closed_by=data.context.actor_id,
    )

    record_audit_event(
        actor_type=data.context.actor_type.value,
        actor_id=data.context.actor_id,
        actor_role=data.context.actor_role,
        organization_id=org.id,
        action="finance.fiscal_period.closed",
        target_type="finance.FiscalPeriodClose",
        target_id=close.id,
        correlation_id=data.context.correlation_id,
        metadata={
            "fiscal_year": period.fiscal_year_label,
            "fiscal_period": period.number,
        },
    )

    return CloseFiscalPeriodResult(
        fiscal_year=period.fiscal_year_label,
        fiscal_period=period.number,
        is_closed=True,
    )
