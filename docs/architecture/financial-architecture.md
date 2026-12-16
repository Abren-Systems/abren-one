# Financial Architecture

> **Status:** Finance core ledger implemented (chart of accounts, journal entries, posting, reversal, trial balance). Fiscal period management implemented (period resolution/listing, period-close enforcement on posting/reversal, period-scoped trial balance). Budgeting, funding-restriction controls, and FX are not yet implemented. The principles below are locked; changes require an ADR.

## Non-Negotiable Principles

1. Monetary values: `DecimalField` — never `FloatField`
2. Explicit currency on every financial record
3. Posted journal entries: balanced and immutable
4. Corrections: reversal/adjustment entries, not silent rewrites
5. Traceability: every financial transaction links to its originating business event
6. Funding restrictions and budget controls are financial concepts, not labels
7. Financial state transitions require authorization and produce audit events
8. Concurrency protection for contested financial operations (`select_for_update`)
9. The posted accounting records are the **authoritative financial source of truth**. Derived reporting projections and materialized aggregates are permitted for performance, provided they are traceable, reconcilable, and reproducible from the authoritative records

## Currency Model

See [ADR-007](decisions/ADR-007-organization-base-currency-and-fiscal-calendar.md)
for the decision rationale.

Abren One separates an organization's **base currency** from each record's
**transaction currency**:

- **Base currency** — an organization-wide default (`Organization.base_currency`,
  ISO 4217, default `ETB`).
- **Transaction currency** — every financial record carries its own explicit
  ISO 4217 code.

Default resolution for a new record:

```
explicit value  ->  existing record currency  ->  organization base currency
```

Rules:

- **No implicit conversion.** The base currency is a default and a reporting
  label — never a conversion engine. Amounts are never silently converted.
- **No cross-currency sums.** Balances and totals are grouped by currency. A
  single combined figure is only permitted once explicit FX-rate records exist
  (a future layer).

This system is therefore **currency-aware**, not fully multi-currency: recording
multiple currencies is supported, cross-currency consolidation is not.

## Fiscal Calendar

Organizations configure a fiscal-year start via
`Organization.fiscal_year_start_month` / `fiscal_year_start_day` (default
Ethiopian fiscal year: Hamle 1 -> Sene 30, i.e. 8 July -> 7 July). The Finance
domain resolves fiscal years and monthly fiscal periods from that configuration
in `finance/domain/fiscal_calendar.py`.

- Fiscal years and periods are the basis for period-based reporting.
- Journal entry queries label each entry with its resolved fiscal year and
  period.
- Period-close enforcement is implemented: closing a monthly period
  (`FiscalPeriodClose` row, `finance:periods:manage`) locks it. Posting and
  create-and-post are rejected with `FiscalPeriodClosedError` when the entry
  date falls in a closed period; reversal is rejected when the reversal (current)
  date falls in a closed period. Reopening removes the row.
- Period transitions are captured as audit events (`finance.fiscal_period.closed`
  / `finance.fiscal_period.reopened`), not as mutable column state.
- Period-scoped reporting is available: `list_fiscal_periods` reports each
  period's range and closed status, and `get_trial_balance` accepts
  `fiscal_year`/`fiscal_period` for a period-end (closing-balance) view.
