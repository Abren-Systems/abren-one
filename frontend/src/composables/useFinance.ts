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
  GLAccount,
  CreateGLAccountPayload,
  CreateJournalEntryPayload,
  JournalEntry,
  TrialBalance,
} from "@/types/finance";

export type FinanceScope = "all" | "gl_accounts" | "entries" | "trial_balance";

export function useFinance(scope: FinanceScope = "all") {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();
  const lookupsStore = useLookupsStore();

  const glAccountLookups = ref<GLAccount[]>([]);
  const trialBalance = ref<TrialBalance | null>(null);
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

    try {
      const [accLookupRes, , , tbRes] = await Promise.all([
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
        needTrialBalance ? financeApi.getTrialBalance().catch(() => null) : Promise.resolve(undefined),
      ]);

      if (accLookupRes !== null) glAccountLookups.value = accLookupRes;
      if (tbRes !== undefined) trialBalance.value = tbRes;
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Failed to load financial records.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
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
    selectedEntry,
    isLoading,
    errorMessage,
    fieldErrors,
    successMessage,
    loadData,
    createGLAccount,
    createJournalEntry,
    postJournalEntry,
    reverseJournalEntry,
    clearMessages,
  };
}
