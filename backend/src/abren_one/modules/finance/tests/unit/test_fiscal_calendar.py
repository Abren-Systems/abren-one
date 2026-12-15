"""Unit tests for the Finance fiscal calendar domain service."""

from datetime import date

from abren_one.modules.finance.domain.fiscal_calendar import (
    resolve_fiscal_period,
    resolve_fiscal_year,
)

# Ethiopian fiscal year: 8 July -> 7 July (Hamle 1 -> Sene 30).
ETHIOPIA = {"start_month": 7, "start_day": 8}


class TestResolveFiscalYear:
    def test_first_day_of_fiscal_year_starts_new_year(self):
        fy = resolve_fiscal_year(date(2024, 7, 8), **ETHIOPIA)
        assert fy.start == date(2024, 7, 8)
        assert fy.end == date(2025, 7, 7)
        assert fy.label == "2024/25"

    def test_last_day_before_start_belongs_to_prior_year(self):
        fy = resolve_fiscal_year(date(2024, 7, 7), **ETHIOPIA)
        assert fy.start == date(2023, 7, 8)
        assert fy.end == date(2024, 7, 7)
        assert fy.label == "2023/24"

    def test_mid_year_date(self):
        fy = resolve_fiscal_year(date(2025, 1, 15), **ETHIOPIA)
        assert fy.start == date(2024, 7, 8)
        assert fy.end == date(2025, 7, 7)

    def test_calendar_year_start_uses_single_year_label(self):
        fy = resolve_fiscal_year(date(2024, 6, 1), start_month=1, start_day=1)
        assert fy.start == date(2024, 1, 1)
        assert fy.end == date(2024, 12, 31)
        assert fy.label == "2024"


class TestResolveFiscalPeriod:
    def test_first_period_anchored_to_fiscal_start(self):
        period = resolve_fiscal_period(date(2024, 7, 8), **ETHIOPIA)
        assert period.number == 1
        assert period.start == date(2024, 7, 8)
        assert period.end == date(2024, 8, 7)
        assert period.fiscal_year_label == "2024/25"

    def test_day_before_anchor_still_in_first_period(self):
        period = resolve_fiscal_period(date(2024, 8, 7), **ETHIOPIA)
        assert period.number == 1
        assert period.start == date(2024, 7, 8)

    def test_second_period_after_anchor_day(self):
        period = resolve_fiscal_period(date(2024, 8, 8), **ETHIOPIA)
        assert period.number == 2
        assert period.start == date(2024, 8, 8)
        assert period.end == date(2024, 9, 7)

    def test_last_period_of_fiscal_year(self):
        period = resolve_fiscal_period(date(2025, 7, 7), **ETHIOPIA)
        assert period.number == 12
        assert period.start == date(2025, 6, 8)
        assert period.end == date(2025, 7, 7)

    def test_calendar_year_months_are_numbered_naturally(self):
        period = resolve_fiscal_period(date(2024, 3, 15), start_month=1, start_day=1)
        assert period.number == 3
        assert period.start == date(2024, 3, 1)
        assert period.end == date(2024, 3, 31)
