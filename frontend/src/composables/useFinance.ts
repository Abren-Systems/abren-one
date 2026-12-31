import { ref, watch, onMounted, getCurrentInstance } from "vue";
import { parseApiError } from "@/api/client";
import {
  financeApi,
  type ListGLAccountsParams,
  type ListJournalEntriesParams,
} from "@/api/modules/finance";
import { usePaginatedList } from "@/composables/useServerPagination";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { useLookupsStore } from "@/stores/lookups";
import { emptyPage } from "@/types/api";
import type {
  CreateGLAccountPayload,
  CreateJournalEntryPayload,
  FiscalPeriod,
  FiscalPeriodActionPayload,
  GLAccount,
  JournalEntry,
  LedgerIntegrityReport,
  TrialBalance,
  TrialBalanceQuery,
} from "@/types/finance";

export type FinanceScope = "all" | "gl_accounts" | "entries" | "trial_balance" | "fiscal_periods";

export function useFinance(scope: FinanceScope = "all") {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();
  const lookupsStore = useLookupsStore();

  const glAccountLookups = ref<GLAccount[]>([]);
  const trialBalance = ref<TrialBalance | null>(null);
  const trialBalanceQuery = ref<TrialBalanceQuery>({});
  const ledgerIntegrityReport = ref<LedgerIntegrityReport | null>(null);
  const fiscalPeriods = ref<FiscalPeriod[]>([]);
  const fiscalPeriodsLoaded = ref(false);
  const selectedEntry = ref<JournalEntry | null>(null);

  const isLoading = ref(false);
  const errorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string>>({});
  const successMessage = ref<string | null>(null);

  const pageHooks = {
    enabled: () => Boolean(tenantStore.currentOrganizationId),
    onStart: () => {
      isLoading.value = true;
      errorMessage.value = null;
      fieldErrors.value = {};
    },
    onError: (err: unknown) => {
      const parsed = parseApiError(err, "Failed to load financial records.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
    },
    onFinally: () => {
      isLoading.value = false;
    },
  };

  const glAccountList = usePaginatedList<GLAccount, ListGLAccountsParams>(
    (params) => financeApi.getGLAccounts(params).catch(() => emptyPage()),
    pageHooks
  );
  const entryList = usePaginatedList<JournalEntry, ListJournalEntriesParams>(
    (params) => financeApi.getJournalEntries(params).catch(() => emptyPage()),
    pageHooks
  );

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};

    const needAccountTable = scope === "all" || scope === "gl_accounts";
    const needAccountLookups = scope === "entries";
    const needEntries = scope === "all" || scope === "entries";
    const needTrialBalance = scope === "all" || scope === "trial_balance";
    const needFiscalPeriods =
      scope === "all" || scope === "trial_balance" || scope === "fiscal_periods";

    try {
      const [accLookupRes, , , tbRes, fpRes] = await Promise.all([
        needAccountLookups
          ? lookupsStore.resolve("gl_accounts", () =>
              financeApi
                .getGLAccounts({ limit: 500 })
                .then((r) => r.results)
                .catch(() => [])
            )
          : Promise.resolve(null),
        needAccountTable ? glAccountList.load(true) : Promise.resolve(),
        needEntries ? entryList.load(true) : Promise.resolve(),
        needTrialBalance
          ? financeApi.getTrialBalance(trialBalanceQuery.value).catch(() => null)
          : Promise.resolve(undefined),
        needFiscalPeriods
          ? financeApi.getFiscalPeriods().catch(() => null)
          : Promise.resolve(undefined),
      ]);

      if (accLookupRes !== null) glAccountLookups.value = accLookupRes;
      if (tbRes !== undefined) trialBalance.value = tbRes;
      if (fpRes !== undefined) {
        fiscalPeriods.value = Array.isArray(fpRes) ? fpRes : [];
        fiscalPeriodsLoaded.value = fpRes !== null;
      }
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Failed to load financial records.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
    } finally {
      isLoading.value = false;
    }
  }

  async function loadTrialBalance(query: TrialBalanceQuery = {}) {
    if (!tenantStore.currentOrganizationId) return;
    trialBalanceQuery.value = { ...query };
    isLoading.value = true;
    errorMessage.value = null;
    try {
      trialBalance.value = await financeApi.getTrialBalance(query);
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Failed to load trial balance.");
      errorMessage.value = parsed.message;
      toastStore.error(errorMessage.value);
    } finally {
      isLoading.value = false;
    }
  }

  async function verifyLedgerIntegrity() {
    if (!tenantStore.currentOrganizationId) return null;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};
    successMessage.value = null;
    try {
      const report = await financeApi.getLedgerIntegrity();
      ledgerIntegrityReport.value = report;
      if (report.is_healthy) {
        successMessage.value = `Integrity check passed: ${report.entries_checked} posted entries verified.`;
        toastStore.success(successMessage.value);
      } else {
        errorMessage.value = `Integrity check failed: ${report.violations.length} violation(s) detected.`;
        toastStore.error(errorMessage.value);
      }
      return report;
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Failed to verify ledger integrity.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function runMutation<T>(
    action: () => Promise<T>,
    successMsg: string,
    fallbackError: string
  ): Promise<T> {
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};
    successMessage.value = null;

    try {
      const res = await action();
      successMessage.value = successMsg;
      toastStore.success(successMessage.value);
      await loadData();
      return res;
    } catch (err: unknown) {
      const parsed = parseApiError(err, fallbackError);
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  function createGLAccount(data: CreateGLAccountPayload) {
    return runMutation(
      async () => {
        const res = await financeApi.createGLAccount(data);
        lookupsStore.invalidate("gl_accounts");
        return res;
      },
      `Account ${data.code} created successfully.`,
      "Failed to create account."
    );
  }

  function createJournalEntry(data: CreateJournalEntryPayload) {
    return runMutation(
      () => financeApi.createJournalEntry(data),
      "Journal entry recorded successfully.",
      "Failed to record journal entry."
    );
  }

  async function postJournalEntry(id: string) {
    await runMutation(
      () => financeApi.postJournalEntry(id),
      "Journal entry posted to general ledger.",
      "Failed to post journal entry."
    );
  }

  function reverseJournalEntry(id: string, reason: string) {
    return runMutation(
      () => financeApi.reverseJournalEntry(id, reason),
      "Journal entry reversed with offsetting entry.",
      "Failed to reverse journal entry."
    );
  }

  function closeFiscalPeriod(data: FiscalPeriodActionPayload) {
    return runMutation(
      () => financeApi.closeFiscalPeriod(data),
      `Fiscal period ${data.fiscal_year} P${data.fiscal_period} closed.`,
      "Failed to close fiscal period."
    );
  }

  function reopenFiscalPeriod(data: FiscalPeriodActionPayload) {
    return runMutation(
      () => financeApi.reopenFiscalPeriod(data),
      `Fiscal period ${data.fiscal_year} P${data.fiscal_period} reopened.`,
      "Failed to reopen fiscal period."
    );
  }

  function clearMessages() {
    errorMessage.value = null;
    fieldErrors.value = {};
    successMessage.value = null;
  }

  watch(
    () => tenantStore.currentOrganizationId,
    () => {
      glAccountList.resetPage();
      entryList.resetPage();
      trialBalanceQuery.value = {};
      ledgerIntegrityReport.value = null;
      void loadData();
    }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      void loadData();
    });
  }

  return {
    glAccounts: scope === "entries" ? glAccountLookups : glAccountList.items,
    glAccountsLoaded: glAccountList.hasLoaded,
    glAccountsPagination: glAccountList.pagination,
    journalEntries: entryList.items,
    journalEntriesLoaded: entryList.hasLoaded,
    journalEntriesPagination: entryList.pagination,
    trialBalance,
    ledgerIntegrityReport,
    fiscalPeriods,
    fiscalPeriodsLoaded,
    selectedEntry,
    isLoading,
    errorMessage,
    fieldErrors,
    successMessage,
    loadData,
    loadTrialBalance,
    verifyLedgerIntegrity,
    createGLAccount,
    createJournalEntry,
    postJournalEntry,
    reverseJournalEntry,
    closeFiscalPeriod,
    reopenFiscalPeriod,
    clearMessages,
  };
}
