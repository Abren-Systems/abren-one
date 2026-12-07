import { ref, watch, onMounted, getCurrentInstance } from "vue";
import { parseApiError } from "@/api/client";
import { financeApi } from "@/api/modules/finance";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { useLookupsStore } from "@/stores/lookups";
import type {
  Account,
  CreateAccountPayload,
  CreateJournalEntryPayload,
  JournalEntry,
  TrialBalance,
} from "@/types/finance";

export type FinanceScope = "all" | "accounts" | "entries" | "trial_balance";

export function useFinance(scope: FinanceScope = "all") {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();
  const lookupsStore = useLookupsStore();

  const accounts = ref<Account[]>([]);
  const journalEntries = ref<JournalEntry[]>([]);
  const trialBalance = ref<TrialBalance | null>(null);
  const selectedEntry = ref<JournalEntry | null>(null);

  const isLoading = ref(false);
  const errorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string>>({});
  const successMessage = ref<string | null>(null);

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};

    const needAccounts = scope === "all" || scope === "accounts" || scope === "entries";
    const needEntries = scope === "all" || scope === "entries";
    const needTrialBalance = scope === "all" || scope === "trial_balance";

    try {
      const fetchAccounts =
        scope === "entries"
          ? lookupsStore.resolve("accounts", () => financeApi.getAccounts().catch(() => []))
          : financeApi
              .getAccounts()
              .catch(() => [])
              .then((res) => {
                lookupsStore.set("accounts", res);
                return res;
              });

      const [accsRes, entriesRes, tbRes] = await Promise.all([
        needAccounts ? fetchAccounts : Promise.resolve(null),
        needEntries ? financeApi.getJournalEntries().catch(() => []) : Promise.resolve(null),
        needTrialBalance ? financeApi.getTrialBalance().catch(() => null) : Promise.resolve(undefined),
      ]);

      if (accsRes !== null) accounts.value = accsRes;
      if (entriesRes !== null) journalEntries.value = entriesRes;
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

  function createAccount(data: CreateAccountPayload) {
    return runMutation(
      async () => {
        const res = await financeApi.createAccount(data);
        lookupsStore.invalidate("accounts");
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
      loadData();
    }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      loadData();
    });
  }

  return {
    accounts,
    journalEntries,
    trialBalance,
    selectedEntry,
    isLoading,
    errorMessage,
    fieldErrors,
    successMessage,
    loadData,
    createAccount,
    createJournalEntry,
    postJournalEntry,
    reverseJournalEntry,
    clearMessages,
  };
}
