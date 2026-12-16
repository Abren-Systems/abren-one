# Finance Module

## Overview

The Finance module provides core double-entry bookkeeping, general ledger, chart of accounts management, balanced journal entries, and financial controls for organizations operating within Abren One.

## Principles

1. **Double-Entry Bookkeeping**: Every transaction is recorded through balanced debit and credit journal entry lines (`sum(debits) == sum(credits)`).
2. **Immutability of Posted Records**: Once a journal entry is posted, it cannot be edited or deleted. Corrections are performed via reversal and adjusting entries.
3. **Explicit Currency with Base-Currency Defaults**: Every account and transaction uses an explicit ISO 4217 currency code and exact `Decimal` precision (never floating-point). When a caller omits a currency, it resolves to the organization's base currency (`ETB` by default). Amounts are never implicitly converted, and totals are never summed across currencies. See [ADR-007](../../architecture/decisions/ADR-007-organization-base-currency-and-fiscal-calendar.md).
4. **Fiscal Calendar & Period Locking**: The domain resolves the fiscal year and monthly fiscal period containing a date from the organization's configured fiscal-year start (`domain/fiscal_calendar.py`), and journal entry queries label each entry with its fiscal year and period. Monthly periods can be closed and reopened (`finance:periods:manage`); posting, create-and-post, and reversal into a closed period are rejected with `FiscalPeriodClosedError`. See [ADR-007](../../architecture/decisions/ADR-007-organization-base-currency-and-fiscal-calendar.md).
5. **Auditability & Traceability**: Every state transition (drafting, posting, reversing) generates an audit event with actor identity and correlation tracking.

## Components

- **Chart of Accounts (`GLAccount`)**: Structured classification of general-ledger accounts (`ASSET`, `LIABILITY`, `EQUITY`, `REVENUE`, `EXPENSE`). Named `GLAccount` (not `Account`) to distinguish ledger accounts from bank/cash accounts — see [ADR-008](../../architecture/decisions/ADR-008-ubiquitous-language-and-naming-conventions.md).
- **Journal Entries (`JournalEntry`)**: Transaction headers tracking date, memo, status (`DRAFT`, `POSTED`, `REVERSED`), posting metadata, and reversal links.
- **Journal Lines (`JournalLine`)**: Granular debit and credit legs attached to a journal entry with database check constraints preventing simultaneous debit and credit on the same line.
- **Trial Balance (`get_trial_balance`)**: Authoritative aggregation of all posted debit and credit balances verifying overall ledger equilibrium. Accepts an optional `fiscal_year` + `fiscal_period` to return a period-end (closing-balance) view.
- **Fiscal Calendar (`fiscal_calendar`)**: Pure domain service that resolves the fiscal year and monthly fiscal period containing a given date, from the organization's configured fiscal-year start (default Ethiopian fiscal year, 8 July -> 7 July). Consumed by journal entry queries to label entries with their fiscal year and period, and by period-close enforcement.
- **Fiscal Period Close (`FiscalPeriodClose`)**: Records that a monthly fiscal period is closed for an organization. A row's existence means the period is locked; reopening removes the row. Close/reopen transitions are captured as audit events rather than column state.

## Public Interface (`public.py`)

- Value objects & enums: `GLAccountType`, `JournalEntryStatus`, `Money`, `NormalBalance`
- Result DTOs: `GLAccountByCodeResult`, `GLAccountDetailResult`, `GLAccountSummaryResult`, `JournalEntryDetailResult`, `JournalLineDetailResult`, `JournalEntrySummaryResult`, `TrialBalanceItem`, `TrialBalanceResult`, `FiscalPeriodSummaryResult`
- Commands: `create_gl_account`, `create_journal_entry`, `post_journal_entry`, `reverse_journal_entry`, `close_fiscal_period`, `reopen_fiscal_period`
- Queries: `get_gl_account`, `get_gl_account_by_code`, `list_gl_accounts`, `get_journal_entry`, `list_journal_entries`, `get_trial_balance`, `list_fiscal_periods`
- Exceptions: `FinanceDomainError`, `GLAccountNotFoundError`, `JournalEntryNotFoundError`, `UnbalancedJournalEntryError`, `ImmutableJournalEntryError`, `InvalidJournalLineError`, `InvalidGLAccountTypeError`, `CurrencyMismatchError`, `FiscalPeriodClosedError`, `FiscalPeriodNotClosedError`
