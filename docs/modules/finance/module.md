# Finance Module

## Overview

The Finance module provides core double-entry bookkeeping, general ledger, chart of accounts management, balanced journal entries, and financial controls for organizations operating within Abren One.

## Principles

1. **Double-Entry Bookkeeping**: Every transaction is recorded through balanced debit and credit journal entry lines (`sum(debits) == sum(credits)`).
2. **Immutability of Posted Records**: Once a journal entry is posted, it cannot be edited or deleted. Corrections are performed via reversal and adjusting entries.
3. **Explicit Currency with Base-Currency Defaults**: Every account and transaction uses an explicit ISO 4217 currency code and exact `Decimal` precision (never floating-point). When a caller omits a currency, it resolves to the organization's base currency (`ETB` by default). Amounts are never implicitly converted, and totals are never summed across currencies. See [ADR-007](../../architecture/decisions/ADR-007-organization-base-currency-and-fiscal-calendar.md).
4. **Fiscal Calendar Resolution**: The domain resolves the fiscal year and monthly fiscal period containing a date from the organization's configured fiscal-year start (`domain/fiscal_calendar.py`), and journal entry queries label each entry with its fiscal year and period. Period-aligned reporting and fiscal-period enforcement are not yet wired.
5. **Auditability & Traceability**: Every state transition (drafting, posting, reversing) generates an audit event with actor identity and correlation tracking.

## Components

- **Chart of Accounts (`Account`)**: Structured classification of financial accounts (`ASSET`, `LIABILITY`, `EQUITY`, `REVENUE`, `EXPENSE`).
- **Journal Entries (`JournalEntry`)**: Transaction headers tracking date, memo, status (`DRAFT`, `POSTED`, `REVERSED`), posting metadata, and reversal links.
- **Journal Lines (`JournalLine`)**: Granular debit and credit legs attached to a journal entry with database check constraints preventing simultaneous debit and credit on the same line.
- **Trial Balance (`get_trial_balance`)**: Authoritative aggregation of all posted debit and credit balances verifying overall ledger equilibrium.
- **Fiscal Calendar (`fiscal_calendar`)**: Pure domain service that resolves the fiscal year and monthly fiscal period containing a given date, from the organization's configured fiscal-year start (default Ethiopian fiscal year, 8 July -> 7 July). Consumed by journal entry queries to label entries with their fiscal year and period; period-aligned reporting and enforcement are not yet wired.

## Public Interface (`public.py`)

- `AccountDTO`, `JournalEntryDTO`, `JournalLineDTO`, `TrialBalanceItemDTO`, `TrialBalanceDTO`
- Queries: `get_account_public`, `list_accounts_public`, `get_journal_entry_public`, `get_trial_balance_public`
- Commands: `create_account_public`, `create_journal_entry_public`, `post_journal_entry_public`, `reverse_journal_entry_public`
