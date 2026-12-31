from django.urls import path

from abren_one.modules.finance.interfaces.api.v1.views import (
    FiscalPeriodCloseView,
    FiscalPeriodListView,
    FiscalPeriodReopenView,
    GLAccountDetailView,
    GLAccountListCreateView,
    JournalEntryDetailView,
    JournalEntryListCreateView,
    JournalEntryPostView,
    JournalEntryReverseView,
    LedgerIntegrityView,
    TrialBalanceView,
)

urlpatterns = [
    path("gl-accounts/", GLAccountListCreateView.as_view(), name="gl-account-list-create"),
    path("gl-accounts/<uuid:account_id>/", GLAccountDetailView.as_view(), name="gl-account-detail"),
    path("journal-entries/", JournalEntryListCreateView.as_view(), name="journal-entry-list-create"),
    path("journal-entries/<uuid:journal_entry_id>/", JournalEntryDetailView.as_view(), name="journal-entry-detail"),
    path("journal-entries/<uuid:journal_entry_id>/post/", JournalEntryPostView.as_view(), name="journal-entry-post"),
    path(
        "journal-entries/<uuid:journal_entry_id>/reverse/",
        JournalEntryReverseView.as_view(),
        name="journal-entry-reverse",
    ),
    path("trial-balance/", TrialBalanceView.as_view(), name="trial-balance"),
    path("ledger-integrity/", LedgerIntegrityView.as_view(), name="ledger-integrity"),
    path("fiscal-periods/", FiscalPeriodListView.as_view(), name="fiscal-period-list"),
    path("fiscal-periods/close/", FiscalPeriodCloseView.as_view(), name="fiscal-period-close"),
    path("fiscal-periods/reopen/", FiscalPeriodReopenView.as_view(), name="fiscal-period-reopen"),
]
