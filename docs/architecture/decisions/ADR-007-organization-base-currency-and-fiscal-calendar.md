# ADR-007: Organization Base Currency and Fiscal Calendar

## Status

Accepted

## Context

Abren One serves small NGOs in Ethiopia. Two organization-wide financial
settings were previously implicit or missing:

1. **Currency** — financial records carried USD defaults hardcoded on models
   and in frontend modals, with no organization-level default.
2. **Fiscal calendar** — there was no concept of a fiscal year or period
   anywhere in the system, so reporting could not align with the Ethiopian
   fiscal year (Hamle 1 -> Sene 30, i.e. 8 July -> 7 July).

The question was *where* to model these: as loose fields on `Organization`, as
a standalone platform settings layer, or not at all.

## Decision

### 1. Base currency lives on the Organization

`Organization.base_currency` (ISO 4217, default `ETB`) is the organization-wide
default. Every financial record continues to carry its **own explicit**
currency. Default resolution for a new record is:

```
explicit value  ->  existing record currency  ->  organization base currency
```

- **No implicit conversion.** The base currency is a default and a reporting
  label, never a conversion engine.
- **No cross-currency sums.** Balances and totals are grouped by currency. A
  single combined figure is only permitted once explicit FX-rate records exist.

### 2. Fiscal calendar is configuration on the Organization

`Organization.fiscal_year_start_month` / `fiscal_year_start_day` (default
`7` / `8` — the Ethiopian fiscal year) configure the fiscal calendar. The
Finance domain resolves fiscal years and monthly fiscal periods from that
configuration (`finance/domain/fiscal_calendar.py`), independent of DRF, HTTP,
and the ORM.

### 3. Both settings are co-located, not yet a settings module

Currency and fiscal settings are plain fields on `Organization`. They are not
(yet) extracted into a dedicated settings aggregate or platform module.

## Alternatives Considered

### Platform-level / global default currency (rejected for now)

Make the default currency a first-class configuration owned by the platform
layer. Conceptually cleaner and gives each module a single downward dependency,
but introduces a settings abstraction and a module contract before there is more
than one configuration concern to justify it. It is a behaviour-preserving
refactor that can be introduced later without changing the underlying data.

### Full FX multi-currency now (rejected)

Add a dated FX-rate table and convert/consolidate into the base currency. This
is the true "multi-currency" capability, but it requires a rate source, a
posting-time conversion policy, and realized/unrealized FX gain/loss accounts.
Deferred as a distinct layer; the base-currency anchor is its prerequisite.

## Consequences

### Positive

- Ethiopian NGOs get a correct default (`ETB`, Ethiopian fiscal year) with no
  per-record configuration.
- The ledger stays auditable: every amount is explicit and never silently
  converted.
- The base-currency anchor and fiscal settings are exactly what the period-close
  workflow (now implemented) and a future FX layer build on.

### Negative / Deferred

- This is **currency-aware**, not fully multi-currency: cross-currency
  consolidation is not possible until an FX layer exists. Documentation must
  not describe the system as multi-currency.
- The base-currency / fiscal settings fallback is a convenience default; the
  ledger-posting boundary should not rely on it to mask omitted currencies.
- Changing an organization's base currency after postings implies a restatement
  and is not yet guarded. (Period-close enforcement, by contrast, is now
  implemented; see the Financial Architecture.)
