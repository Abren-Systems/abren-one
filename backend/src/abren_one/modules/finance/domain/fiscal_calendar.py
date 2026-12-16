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


def fiscal_year_start_from_label(label: str) -> int:
    """Return the Gregorian start year encoded in a fiscal-year label.

    Labels produced by :func:`resolve_fiscal_year` are of the form ``"2025/26"``
    (or ``"2025"`` when a fiscal year stays within one Gregorian year).
    """
    head = label.split("/", 1)[0].strip()
    if not head.isdigit():
        raise ValueError(f"Invalid fiscal year label: {label!r}")
    return int(head)


def iter_fiscal_periods(fiscal_year: FiscalYear) -> list[FiscalPeriod]:
    """Return the 12 monthly fiscal periods of ``fiscal_year``, in order.

    Periods are anchored to the fiscal-year start day (e.g. 8 July -> 7 August
    for period 1 when the fiscal year starts on 8 July).
    """
    periods: list[FiscalPeriod] = []
    for number in range(1, 13):
        period_start = _add_months(fiscal_year.start, number - 1)
        period_end = _add_months(period_start, 1) - timedelta(days=1)
        periods.append(
            FiscalPeriod(
                number=number,
                start=period_start,
                end=period_end,
                fiscal_year_label=fiscal_year.label,
            )
        )
    return periods


def resolve_period(
    fiscal_year_label: str,
    period_number: int,
    *,
    start_month: int,
    start_day: int,
) -> FiscalPeriod:
    """Resolve the monthly fiscal period ``period_number`` of ``fiscal_year_label``.

    ``period_number`` is 1..12 and ``fiscal_year_label`` is the label produced by
    :func:`resolve_fiscal_year` (e.g. ``"2025/26"``).
    """
    if not 1 <= period_number <= 12:
        raise ValueError(f"Fiscal period number must be between 1 and 12, got {period_number}.")

    start_year = fiscal_year_start_from_label(fiscal_year_label)
    fiscal_year_start = _fiscal_start_in(start_year, start_month, start_day)
    period_start = _add_months(fiscal_year_start, period_number - 1)
    period_end = _add_months(period_start, 1) - timedelta(days=1)
    return FiscalPeriod(
        number=period_number,
        start=period_start,
        end=period_end,
        fiscal_year_label=resolve_fiscal_year(
            period_start, start_month=start_month, start_day=start_day
        ).label,
    )
