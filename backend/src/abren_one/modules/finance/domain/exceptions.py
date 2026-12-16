"""Exceptions for the Finance domain."""

from __future__ import annotations

from abren_one.platform.common.exceptions import DomainError, NotFoundError


class FinanceDomainError(DomainError):
    """Base exception for domain errors in Finance."""


class UnbalancedJournalEntryError(FinanceDomainError):
    """Raised when a journal entry's debits do not equal its credits."""


class ImmutableJournalEntryError(FinanceDomainError):
    """Raised when attempting to modify or delete a posted or reversed journal entry."""


class InvalidJournalLineError(FinanceDomainError):
    """Raised when a journal line has invalid debit/credit configuration."""


class InvalidGLAccountTypeError(FinanceDomainError):
    """Raised when an invalid account type is specified."""


class CurrencyMismatchError(FinanceDomainError):
    """Raised when journal lines or accounts have incompatible currencies."""


class FiscalPeriodClosedError(FinanceDomainError):
    """Raised when a posting targets a fiscal period that has been closed.

    Closed periods are locked: new journal entries cannot be posted into them.
    Corrections to a closed period are made through adjusting entries in an open
    period, never by reopening the closed period.
    """


class FiscalPeriodNotClosedError(FinanceDomainError):
    """Raised when attempting to reopen a fiscal period that is not closed."""


class GLAccountNotFoundError(NotFoundError, FinanceDomainError):
    """Raised when an account is not found in the current organization."""


class JournalEntryNotFoundError(NotFoundError, FinanceDomainError):
    """Raised when a journal entry is not found in the current organization."""
