import { ref, watch, onMounted, getCurrentInstance } from "vue";
import { parseApiError } from "@/api/client";
import { beneficiariesApi } from "@/api/modules/beneficiaries";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { useLookupsStore } from "@/stores/lookups";
import type {
  Beneficiary,
  RecordDeliveryPayload,
  RegisterBeneficiaryPayload,
  ServiceDelivery,
} from "@/types/beneficiary";

export type BeneficiariesScope = "all" | "beneficiaries" | "deliveries";

export function useBeneficiaries(scope: BeneficiariesScope = "all") {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();
  const lookupsStore = useLookupsStore();

  const beneficiaries = ref<Beneficiary[]>([]);
  const deliveries = ref<ServiceDelivery[]>([]);

  const isLoading = ref(false);
  const errorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string>>({});
  const successMessage = ref<string | null>(null);

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};

    const needBeneficiaries = scope === "all" || scope === "beneficiaries" || scope === "deliveries";
    const needDeliveries = scope === "all" || scope === "deliveries";

    try {
      const fetchBeneficiaries =
        scope === "deliveries"
          ? lookupsStore.resolve("beneficiaries", () =>
              beneficiariesApi.getBeneficiaries().catch(() => [])
            )
          : beneficiariesApi
              .getBeneficiaries()
              .catch(() => [])
              .then((res) => {
                lookupsStore.set("beneficiaries", res);
                return res;
              });

      const [bRes, dRes] = await Promise.all([
        needBeneficiaries ? fetchBeneficiaries : Promise.resolve(null),
        needDeliveries ? beneficiariesApi.getDeliveries().catch(() => []) : Promise.resolve(null),
      ]);
      if (bRes !== null) beneficiaries.value = bRes;
      if (dRes !== null) deliveries.value = dRes;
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
      loadData();
    }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      loadData();
    });
  }

  return {
    beneficiaries,
    deliveries,
    isLoading,
    errorMessage,
    fieldErrors,
    successMessage,
    loadData,
    registerBeneficiary,
    recordDelivery,
    clearMessages,
  };
}
