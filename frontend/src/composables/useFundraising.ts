import { ref, watch, onMounted, getCurrentInstance } from "vue";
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
  const successMessage = ref<string | null>(null);

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;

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
      const error = err as Error;
      errorMessage.value = error.message || "Failed to load fundraising data.";
      toastStore.error(errorMessage.value);
    } finally {
      isLoading.value = false;
    }
  }

  async function createDonor(data: CreateDonorPayload) {
    isLoading.value = true;
    errorMessage.value = null;
    successMessage.value = null;

    try {
      const res = await fundraisingApi.createDonor(data);
      lookupsStore.invalidate("donors");
      successMessage.value = `Donor "${data.name}" added successfully.`;
      toastStore.success(successMessage.value);
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as any;
      errorMessage.value = error?.data?.detail || error.message || "Failed to add donor.";
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function createGrant(data: CreateGrantPayload) {
    isLoading.value = true;
    errorMessage.value = null;
    successMessage.value = null;

    try {
      const res = await fundraisingApi.createGrant(data);
      lookupsStore.invalidate("grants");
      successMessage.value = `Grant "${data.title}" registered successfully.`;
      toastStore.success(successMessage.value);
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as any;
      errorMessage.value = error?.data?.detail || error.message || "Failed to register grant.";
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function awardGrant(id: string, notes?: string) {
    isLoading.value = true;
    errorMessage.value = null;
    successMessage.value = null;

    try {
      const res = await fundraisingApi.awardGrant(id, notes);
      lookupsStore.invalidate("grants");
      successMessage.value = "Grant awarded successfully.";
      toastStore.success(successMessage.value);
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as any;
      errorMessage.value = error?.data?.detail || error.message || "Failed to award grant.";
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function activateGrant(id: string, notes?: string) {
    isLoading.value = true;
    errorMessage.value = null;
    successMessage.value = null;

    try {
      const res = await fundraisingApi.activateGrant(id, notes);
      lookupsStore.invalidate("grants");
      successMessage.value = "Grant activated for program implementation.";
      toastStore.success(successMessage.value);
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as any;
      errorMessage.value = error?.data?.detail || error.message || "Failed to activate grant.";
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function closeGrant(id: string, reason?: string) {
    isLoading.value = true;
    errorMessage.value = null;
    successMessage.value = null;

    try {
      const res = await fundraisingApi.closeGrant(id, reason);
      lookupsStore.invalidate("grants");
      successMessage.value = "Grant closed successfully.";
      toastStore.success(successMessage.value);
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as any;
      errorMessage.value = error?.data?.detail || error.message || "Failed to close grant.";
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function recordDonation(data: RecordDonationPayload) {
    isLoading.value = true;
    errorMessage.value = null;
    successMessage.value = null;

    try {
      const res = await fundraisingApi.recordDonation(data);
      successMessage.value = "Donation contribution recorded successfully.";
      toastStore.success(successMessage.value);
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as any;
      errorMessage.value = error?.data?.detail || error.message || "Failed to record donation.";
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  function clearMessages() {
    errorMessage.value = null;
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
