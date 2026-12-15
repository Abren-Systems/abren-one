import { ref, watch, onMounted, getCurrentInstance } from "vue";
import { parseApiError } from "@/api/client";
import {
  beneficiariesApi,
  type ListBeneficiariesParams,
  type ListDeliveriesParams,
} from "@/api/modules/beneficiaries";
import { usePaginatedList } from "@/composables/useServerPagination";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { useLookupsStore } from "@/stores/lookups";
import { emptyPage } from "@/types/api";
import type {
  Beneficiary,
  RecordDeliveryPayload,
  RegisterBeneficiaryPayload,
  ServiceDelivery,
  UpdateBeneficiaryPayload,
} from "@/types/beneficiary";

export type BeneficiariesScope = "all" | "beneficiaries" | "deliveries";

export function useBeneficiaries(scope: BeneficiariesScope = "all") {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();
  const lookupsStore = useLookupsStore();

  const beneficiaryLookups = ref<Beneficiary[]>([]);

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
      const parsed = parseApiError(err, "Failed to load beneficiary records.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
    },
    onFinally: () => {
      isLoading.value = false;
    },
  };

  const beneficiaryList = usePaginatedList<Beneficiary, ListBeneficiariesParams>(
    (params) => beneficiariesApi.getBeneficiaries(params).catch(() => emptyPage()),
    pageHooks
  );
  const deliveryList = usePaginatedList<ServiceDelivery, ListDeliveriesParams>(
    (params) => beneficiariesApi.getDeliveries(params).catch(() => emptyPage()),
    pageHooks
  );

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};

    const needBeneficiaryTable = scope === "all" || scope === "beneficiaries";
    const needBeneficiaryLookups = scope === "deliveries";
    const needDeliveries = scope === "all" || scope === "deliveries";

    try {
      const [bLookup] = await Promise.all([
        needBeneficiaryLookups
          ? lookupsStore.resolve("beneficiaries", () =>
              beneficiariesApi
                .getBeneficiaries({ limit: 500 })
                .then((r) => r.results)
                .catch(() => [])
            )
          : Promise.resolve(null),
        needBeneficiaryTable ? beneficiaryList.load(true) : Promise.resolve(),
        needDeliveries ? deliveryList.load(true) : Promise.resolve(),
      ]);
      if (bLookup !== null) beneficiaryLookups.value = bLookup;
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Failed to load beneficiary records.");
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

  function registerBeneficiary(payload: RegisterBeneficiaryPayload) {
    const name =
      payload.household_name ||
      `${payload.first_name || ""} ${payload.last_name || ""}`.trim() ||
      "Beneficiary";
    return runMutation(
      async () => {
        const res = await beneficiariesApi.registerBeneficiary(payload);
        lookupsStore.invalidate("beneficiaries");
        return res;
      },
      `Registered "${name}" successfully.`,
      "Failed to register beneficiary."
    );
  }

  function updateBeneficiary(id: string, payload: UpdateBeneficiaryPayload) {
    return runMutation(
      async () => {
        const res = await beneficiariesApi.updateBeneficiary(id, payload);
        lookupsStore.invalidate("beneficiaries");
        return res;
      },
      "Beneficiary profile updated successfully.",
      "Failed to update beneficiary."
    );
  }

  function recordDelivery(payload: RecordDeliveryPayload) {
    return runMutation(
      () => beneficiariesApi.recordDelivery(payload),
      "Service delivery event recorded successfully.",
      "Failed to record service delivery."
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
      beneficiaryList.resetPage();
      deliveryList.resetPage();
      void loadData();
    }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      void loadData();
    });
  }

  return {
    beneficiaries: scope === "deliveries" ? beneficiaryLookups : beneficiaryList.items,
    beneficiariesLoaded: beneficiaryList.hasLoaded,
    beneficiariesPagination: beneficiaryList.pagination,
    deliveries: deliveryList.items,
    deliveriesLoaded: deliveryList.hasLoaded,
    deliveriesPagination: deliveryList.pagination,
    isLoading,
    errorMessage,
    fieldErrors,
    successMessage,
    loadData,
    registerBeneficiary,
    updateBeneficiary,
    recordDelivery,
    clearMessages,
  };
}
