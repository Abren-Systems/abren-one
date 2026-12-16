"""Public interface for the Finance module (§3.1, §3.4).

Other modules must import ONLY from this file.
"""

from abren_one.modules.finance.application.commands.close_fiscal_period import (
    CloseFiscalPeriodInput,
    CloseFiscalPeriodResult,
)
from abren_one.modules.finance.application.commands.close_fiscal_period import (
    execute as close_fiscal_period,
)
from abren_one.modules.finance.application.commands.create_gl_account import (
    CreateGLAccountInput,
    CreateGLAccountResult,
)
from abren_one.modules.finance.application.commands.create_gl_account import (
    execute as create_gl_account,
)
from abren_one.modules.finance.application.commands.create_journal_entry import (
    CreateJournalEntryInput,
    CreateJournalEntryResult,
    JournalLineInput,
)
from abren_one.modules.finance.application.commands.create_journal_entry import (
    execute as create_journal_entry,
)
from abren_one.modules.finance.application.commands.post_journal_entry import (
    PostJournalEntryInput,
    PostJournalEntryResult,
)
from abren_one.modules.finance.application.commands.post_journal_entry import (
    execute as post_journal_entry,
)
from abren_one.modules.finance.application.commands.reopen_fiscal_period import (
    ReopenFiscalPeriodInput,
    ReopenFiscalPeriodResult,
)
from abren_one.modules.finance.application.commands.reopen_fiscal_period import (
    execute as reopen_fiscal_period,
)
from abren_one.modules.finance.application.commands.reverse_journal_entry import (
    ReverseJournalEntryInput,
    ReverseJournalEntryResult,
)
from abren_one.modules.finance.application.commands.reverse_journal_entry import (
    execute as reverse_journal_entry,
)
from abren_one.modules.finance.application.exceptions import (
    CurrencyMismatchError,
    FinanceDomainError,
    FiscalPeriodClosedError,
    FiscalPeriodNotClosedError,
    GLAccountNotFoundError,
    ImmutableJournalEntryError,
    InvalidGLAccountTypeError,
    InvalidJournalLineError,
    JournalEntryNotFoundError,
    UnbalancedJournalEntryError,
)
from abren_one.modules.finance.application.queries.get_gl_account import (
    GLAccountDetailResult,
)
from abren_one.modules.finance.application.queries.get_gl_account import (
    execute as get_gl_account,
)
from abren_one.modules.finance.application.queries.get_gl_account_by_code import (
    GLAccountByCodeResult,
)
from abren_one.modules.finance.application.queries.get_gl_account_by_code import (
    execute as get_gl_account_by_code,
)
from abren_one.modules.finance.application.queries.get_journal_entry import (
    JournalEntryDetailResult,
    JournalLineDetailResult,
)
from abren_one.modules.finance.application.queries.get_journal_entry import (
    execute as get_journal_entry,
)
from abren_one.modules.finance.application.queries.get_trial_balance import (
    TrialBalanceItem,
    TrialBalanceResult,
)
from abren_one.modules.finance.application.queries.get_trial_balance import (
    execute as get_trial_balance,
)
from abren_one.modules.finance.application.queries.has_chart_of_accounts import (
    execute as has_chart_of_accounts,
)
from abren_one.modules.finance.application.queries.list_fiscal_periods import (
    FiscalPeriodSummaryResult,
)
from abren_one.modules.finance.application.queries.list_fiscal_periods import (
    execute as list_fiscal_periods,
)
from abren_one.modules.finance.application.queries.list_gl_accounts import (
    GLAccountSummaryResult,
)
from abren_one.modules.finance.application.queries.list_gl_accounts import (
    execute as list_gl_accounts,
)
from abren_one.modules.finance.application.queries.list_journal_entries import (
    JournalEntrySummaryResult,
)
from abren_one.modules.finance.application.queries.list_journal_entries import (
    execute as list_journal_entries,
)
from abren_one.modules.finance.domain.value_objects import (
    GLAccountType,
    JournalEntryStatus,
    Money,
    NormalBalance,
)

__all__ = [
    # Enums & Value Objects
    "GLAccountType",
    "JournalEntryStatus",
    "Money",
    "NormalBalance",
    # DTOs
    "GLAccountByCodeResult",
    "CreateGLAccountInput",
    "CreateGLAccountResult",
    "JournalLineInput",
    "CreateJournalEntryInput",
    "CreateJournalEntryResult",
    "PostJournalEntryInput",
    "PostJournalEntryResult",
    "CloseFiscalPeriodInput",
    "CloseFiscalPeriodResult",
    "ReopenFiscalPeriodInput",
    "ReopenFiscalPeriodResult",
    "ReverseJournalEntryInput",
    "ReverseJournalEntryResult",
    "GLAccountDetailResult",
    "GLAccountSummaryResult",
    "JournalEntryDetailResult",
    "JournalLineDetailResult",
    "JournalEntrySummaryResult",
    "FiscalPeriodSummaryResult",
    "TrialBalanceItem",
    "TrialBalanceResult",
    # Commands
    "create_gl_account",
    "create_journal_entry",
    "post_journal_entry",
    "close_fiscal_period",
    "reopen_fiscal_period",
    "reverse_journal_entry",
    # Queries
    "get_gl_account",
    "get_gl_account_by_code",
    "has_chart_of_accounts",
    "list_gl_accounts",
    "get_journal_entry",
    "list_journal_entries",
    "get_trial_balance",
    "list_fiscal_periods",
    # Exceptions
    "FinanceDomainError",
    "FiscalPeriodClosedError",
    "FiscalPeriodNotClosedError",
    "GLAccountNotFoundError",
    "JournalEntryNotFoundError",
    "UnbalancedJournalEntryError",
    "ImmutableJournalEntryError",
    "InvalidJournalLineError",
    "InvalidGLAccountTypeError",
    "CurrencyMismatchError",
]
