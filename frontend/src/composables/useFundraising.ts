import { ref, watch, onMounted, getCurrentInstance } from "vue";
import { parseApiError } from "@/api/client";
import {
  fundraisingApi,
  type ListDonationsParams,
  type ListDonorsParams,
  type ListGrantsParams,
} from "@/api/modules/fundraising";
import { usePaginatedList } from "@/composables/useServerPagination";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { useLookupsStore } from "@/stores/lookups";
import { emptyPage } from "@/types/api";
import type {
  CreateDonorPayload,
  CreateGrantPayload,
  Donation,
  Donor,
  Grant,
  RecordDonationPayload,
} from "@/types/fundraising";

export type FundraisingScope = "all" | "donors" | "grants" | "donations";

export function useFundraising(scope: FundraisingScope = "all") {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();
  const lookupsStore = useLookupsStore();

  const donorLookups = ref<Donor[]>([]);
  const grantLookups = ref<Grant[]>([]);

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
      const parsed = parseApiError(err, "Failed to load fundraising data.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
    },
    onFinally: () => {
      isLoading.value = false;
    },
  };

  const donorList = usePaginatedList<Donor, ListDonorsParams>(
    (params) => fundraisingApi.getDonors(params).catch(() => emptyPage()),
    pageHooks
  );
  const grantList = usePaginatedList<Grant, ListGrantsParams>(
    (params) => fundraisingApi.getGrants(params).catch(() => emptyPage()),
    pageHooks
  );
  const donationList = usePaginatedList<Donation, ListDonationsParams>(
    (params) => fundraisingApi.getDonations(params).catch(() => emptyPage()),
    pageHooks
  );

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};

    const needDonorTable = scope === "all" || scope === "donors";
    const needDonorLookups = scope === "grants" || scope === "donations";
    const needGrantTable = scope === "all" || scope === "grants";
    const needGrantLookups = scope === "donations";
    const needDonations = scope === "all" || scope === "donations";

    try {
      const [dLookup, gLookup] = await Promise.all([
        needDonorLookups
          ? lookupsStore.resolve("donors", () =>
              fundraisingApi
                .getDonors({ limit: 500 })
                .then((r) => r.results)
                .catch(() => [])
            )
          : Promise.resolve(null),
        needGrantLookups
          ? lookupsStore.resolve("grants", () =>
              fundraisingApi
                .getGrants({ limit: 500 })
                .then((r) => r.results)
                .catch(() => [])
            )
          : Promise.resolve(null),
        needDonorTable ? donorList.load(true) : Promise.resolve(),
        needGrantTable ? grantList.load(true) : Promise.resolve(),
        needDonations ? donationList.load(true) : Promise.resolve(),
      ]);
      if (dLookup !== null) donorLookups.value = dLookup;
      if (gLookup !== null) grantLookups.value = gLookup;
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Failed to load fundraising data.");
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

  function createDonor(data: CreateDonorPayload) {
    return runMutation(
      async () => {
        const res = await fundraisingApi.createDonor(data);
        lookupsStore.invalidate("donors");
        return res;
      },
      `Donor "${data.name}" added successfully.`,
      "Failed to add donor."
    );
  }

  function createGrant(data: CreateGrantPayload) {
    return runMutation(
      async () => {
        const res = await fundraisingApi.createGrant(data);
        lookupsStore.invalidate("grants");
        return res;
      },
      `Grant "${data.title}" registered successfully.`,
      "Failed to register grant."
    );
  }

  function awardGrant(id: string, notes?: string) {
    return runMutation(
      async () => {
        const res = await fundraisingApi.awardGrant(id, notes);
        lookupsStore.invalidate("grants");
        return res;
      },
      "Grant awarded successfully.",
      "Failed to award grant."
    );
  }

  function activateGrant(id: string, notes?: string) {
    return runMutation(
      async () => {
        const res = await fundraisingApi.activateGrant(id, notes);
        lookupsStore.invalidate("grants");
        return res;
      },
      "Grant activated for program implementation.",
      "Failed to activate grant."
    );
  }

  function closeGrant(id: string, reason?: string) {
    return runMutation(
      async () => {
        const res = await fundraisingApi.closeGrant(id, reason);
        lookupsStore.invalidate("grants");
        return res;
      },
      "Grant closed successfully.",
      "Failed to close grant."
    );
  }

  function recordDonation(data: RecordDonationPayload) {
    return runMutation(
      () => fundraisingApi.recordDonation(data),
      "Donation contribution recorded successfully.",
      "Failed to record donation."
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
      donorList.resetPage();
      grantList.resetPage();
      donationList.resetPage();
      void loadData();
    }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      void loadData();
    });
  }

  return {
    donors: scope === "grants" || scope === "donations" ? donorLookups : donorList.items,
    donorsLoaded: donorList.hasLoaded,
    donorsPagination: donorList.pagination,
    grants: scope === "donations" ? grantLookups : grantList.items,
    grantsLoaded: grantList.hasLoaded,
    grantsPagination: grantList.pagination,
    donations: donationList.items,
    donationsLoaded: donationList.hasLoaded,
    donationsPagination: donationList.pagination,
    isLoading,
    errorMessage,
    fieldErrors,
    successMessage,
    loadData,
    createDonor,
    createGrant,
    awardGrant,
    activateGrant,
    closeGrant,
    recordDonation,
    clearMessages,
  };
}
