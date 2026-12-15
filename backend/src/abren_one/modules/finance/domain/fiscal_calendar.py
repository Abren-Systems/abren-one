"""Fiscal calendar domain service.

Resolves fiscal years and monthly fiscal periods for an organization from its
configured fiscal-year start (month, day). This module is pure: it depends only
on the standard library — never on DRF, HTTP, or the Django ORM.

Abren One targets Ethiopian NGOs, whose fiscal year runs Hamle 1 -> Sene 30
(8 July -> 7 July in the Gregorian calendar). Organizations may override the
start month/day (see ``organizations`` module settings).
"""

from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date, timedelta


@dataclass(frozen=True)
class FiscalYear:
    """A fiscal-year span. ``start`` and ``end`` are inclusive."""

    start: date
    end: date
    label: str


@dataclass(frozen=True)
class FiscalPeriod:
    """A monthly fiscal period, numbered 1..12 within its fiscal year."""

    number: int
    start: date
    end: date
    fiscal_year_label: str


def _fiscal_start_in(year: int, start_month: int, start_day: int) -> date:
    """Return the fiscal-year start date whose Gregorian year is ``year``.

    ``start_day`` is clamped to the last valid day of ``start_month``.
    """
    last_day = calendar.monthrange(year, start_month)[1]
    return date(year, start_month, min(start_day, last_day))


def _add_months(value: date, months: int) -> date:
    """Return ``value`` shifted by ``months`` calendar months."""
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    last_day = calendar.monthrange(year, month)[1]
    return date(year, month, min(value.day, last_day))


def resolve_fiscal_year(
    on_date: date,
    *,
    start_month: int,
    start_day: int,
) -> FiscalYear:
    """Resolve the fiscal year containing ``on_date`` for the given start."""
    start_this_year = _fiscal_start_in(on_date.year, start_month, start_day)
    if on_date >= start_this_year:
        start = start_this_year
        end = _fiscal_start_in(on_date.year + 1, start_month, start_day) - timedelta(days=1)
    else:
        start = _fiscal_start_in(on_date.year - 1, start_month, start_day)
        end = start_this_year - timedelta(days=1)

    label = f"{start.year}" if start.year == end.year else f"{start.year}/{end.year % 100:02d}"
    return FiscalYear(start=start, end=end, label=label)


def resolve_fiscal_period(
    on_date: date,
    *,
    start_month: int,
    start_day: int,
) -> FiscalPeriod:
    """Resolve the monthly fiscal period containing ``on_date``.

    Periods are anchored to the fiscal-year start day (e.g. period 1 runs from
    8 July to 7 August when the fiscal year starts on 8 July).
    """
    fiscal_year = resolve_fiscal_year(on_date, start_month=start_month, start_day=start_day)

    months_elapsed = (on_date.year - fiscal_year.start.year) * 12 + (on_date.month - fiscal_year.start.month)
    if on_date.day < fiscal_year.start.day:
        months_elapsed -= 1

    period_start = _add_months(fiscal_year.start, months_elapsed)
    period_end = _add_months(period_start, 1) - timedelta(days=1)
    return FiscalPeriod(
        number=months_elapsed + 1,
        start=period_start,
        end=period_end,
        fiscal_year_label=fiscal_year.label,
    )
