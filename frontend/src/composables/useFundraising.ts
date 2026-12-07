import { ref, watch, onMounted, getCurrentInstance } from "vue";
import { parseApiError } from "@/api/client";
import { fundraisingApi } from "@/api/modules/fundraising";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { useLookupsStore } from "@/stores/lookups";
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

  const donors = ref<Donor[]>([]);
  const grants = ref<Grant[]>([]);
  const donations = ref<Donation[]>([]);

  const isLoading = ref(false);
  const errorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string>>({});
  const successMessage = ref<string | null>(null);

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};

    const needDonors =
      scope === "all" || scope === "donors" || scope === "grants" || scope === "donations";
    const needGrants = scope === "all" || scope === "grants" || scope === "donations";
    const needDonations = scope === "all" || scope === "donations";

    try {
      const fetchDonors =
        scope === "grants" || scope === "donations"
          ? lookupsStore.resolve("donors", () => fundraisingApi.getDonors().catch(() => []))
          : fundraisingApi
              .getDonors()
              .catch(() => [])
              .then((res) => {
                lookupsStore.set("donors", res);
                return res;
              });
      const fetchGrants =
        scope === "donations"
          ? lookupsStore.resolve("grants", () => fundraisingApi.getGrants().catch(() => []))
          : fundraisingApi
              .getGrants()
              .catch(() => [])
              .then((res) => {
                lookupsStore.set("grants", res);
                return res;
              });

      const [d, g, don] = await Promise.all([
        needDonors ? fetchDonors : Promise.resolve(null),
        needGrants ? fetchGrants : Promise.resolve(null),
        needDonations ? fundraisingApi.getDonations().catch(() => []) : Promise.resolve(null),
      ]);
      if (d !== null) donors.value = d;
      if (g !== null) grants.value = g;
      if (don !== null) donations.value = don;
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
      loadData();
    }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      loadData();
    });
  }

  return {
    donors,
    grants,
    donations,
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
