import { ref, watch, onMounted, getCurrentInstance } from "vue";
import { parseApiError } from "@/api/client";
import { procurementApi } from "@/api/modules/procurement";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { useLookupsStore } from "@/stores/lookups";
import type {
  GoodsReceiptNote,
  PurchaseOrder,
  PurchaseRequisition,
  Vendor,
} from "@/types/procurement";

export type ProcurementScope = "all" | "requisitions" | "orders" | "receipts" | "vendors";

export function useProcurement(scope: ProcurementScope = "all") {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();
  const lookupsStore = useLookupsStore();

  const vendors = ref<Vendor[]>([]);
  const requisitions = ref<PurchaseRequisition[]>([]);
  const orders = ref<PurchaseOrder[]>([]);
  const goodsReceipts = ref<GoodsReceiptNote[]>([]);

  const selectedRequisition = ref<PurchaseRequisition | null>(null);
  const selectedOrder = ref<PurchaseOrder | null>(null);
  const selectedGrn = ref<GoodsReceiptNote | null>(null);

  const isLoading = ref(false);
  const errorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string>>({});
  const successMessage = ref<string | null>(null);

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};

    const needVendors = scope === "all" || scope === "vendors" || scope === "orders";
    const needRequisitions = scope === "all" || scope === "requisitions" || scope === "orders";
    const needOrders = scope === "all" || scope === "orders";
    const needReceipts = scope === "all" || scope === "receipts";

    try {
      const fetchVendors =
        scope === "orders"
          ? lookupsStore.resolve("vendors", () => procurementApi.getVendors().catch(() => []))
          : procurementApi
              .getVendors()
              .catch(() => [])
              .then((res) => {
                lookupsStore.set("vendors", res);
                return res;
              });
      const fetchRequisitions =
        scope === "orders"
          ? lookupsStore.resolve("requisitions", () =>
              procurementApi.getRequisitions().catch(() => [])
            )
          : procurementApi
              .getRequisitions()
              .catch(() => [])
              .then((res) => {
                lookupsStore.set("requisitions", res);
                return res;
              });

      const [vRes, rRes, oRes, grnRes] = await Promise.all([
        needVendors ? fetchVendors : Promise.resolve(null),
        needRequisitions ? fetchRequisitions : Promise.resolve(null),
        needOrders ? procurementApi.getOrders().catch(() => []) : Promise.resolve(null),
        needReceipts ? procurementApi.getGoodsReceipts().catch(() => []) : Promise.resolve(null),
      ]);

      if (vRes !== null) vendors.value = vRes;
      if (rRes !== null) requisitions.value = rRes;
      if (oRes !== null) orders.value = oRes;
      if (grnRes !== null) goodsReceipts.value = grnRes;
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Failed to load procurement data.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
    } finally {
      isLoading.value = false;
    }
  }

  async function runAction<T>(
    action: () => Promise<T>,
    successMsg: string,
    fallbackError: string,
    notifyToast = false
  ): Promise<T> {
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};
    successMessage.value = null;

    try {
      const res = await action();
      successMessage.value = successMsg;
      if (notifyToast) toastStore.success(successMessage.value);
      await loadData();
      return res;
    } catch (err: unknown) {
      const parsed = parseApiError(err, fallbackError);
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      if (notifyToast) toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  function createVendor(data: unknown) {
    return runAction(
      async () => {
        const res = await procurementApi.createVendor(data);
        lookupsStore.invalidate("vendors");
        return res;
      },
      "Vendor registered successfully.",
      "Failed to create vendor.",
      true
    );
  }

  async function deactivateVendor(vendorId: string) {
    await runAction(
      async () => {
        await procurementApi.deactivateVendor(vendorId);
        lookupsStore.invalidate("vendors");
      },
      "Vendor deactivated.",
      "Failed to deactivate vendor.",
      true
    );
  }

  function createRequisition(data: unknown) {
    return runAction(
      async () => {
        const res = await procurementApi.createRequisition(data);
        lookupsStore.invalidate("requisitions");
        return res;
      },
      "Requisition created.",
      "Failed to create requisition.",
      true
    );
  }

  async function submitRequisition(id: string) {
    await runAction(
      async () => {
        await procurementApi.submitRequisition(id);
        lookupsStore.invalidate("requisitions");
      },
      "Requisition submitted for approval.",
      "Failed to submit requisition."
    );
  }

  async function approveRequisition(id: string) {
    await runAction(
      async () => {
        await procurementApi.approveRequisition(id);
        lookupsStore.invalidate("requisitions");
      },
      "Requisition approved.",
      "Failed to approve requisition."
    );
  }

  async function rejectRequisition(id: string, reason: string) {
    await runAction(
      async () => {
        await procurementApi.rejectRequisition(id, reason);
        lookupsStore.invalidate("requisitions");
      },
      "Requisition rejected.",
      "Failed to reject requisition."
    );
  }

  async function returnRequisition(id: string) {
    await runAction(
      async () => {
        await procurementApi.returnRequisition(id);
        lookupsStore.invalidate("requisitions");
      },
      "Requisition returned to draft.",
      "Failed to return requisition."
    );
  }

  function createOrder(data: unknown) {
    return runAction(
      () => procurementApi.createOrder(data),
      "Purchase Order created.",
      "Failed to create purchase order."
    );
  }

  async function issueOrder(id: string) {
    await runAction(
      () => procurementApi.issueOrder(id),
      "Purchase Order issued to vendor.",
      "Failed to issue purchase order."
    );
  }

  async function cancelOrder(id: string, reason: string) {
    await runAction(
      () => procurementApi.cancelOrder(id, reason),
      "Purchase Order cancelled.",
      "Failed to cancel purchase order."
    );
  }

  async function closeOrder(id: string) {
    await runAction(
      () => procurementApi.closeOrder(id),
      "Purchase Order closed.",
      "Failed to close purchase order."
    );
  }

  function createGoodsReceipt(data: unknown) {
    return runAction(
      () => procurementApi.createGoodsReceipt(data),
      "Goods Receipt recorded.",
      "Failed to record goods receipt."
    );
  }

  async function inspectGoodsReceipt(id: string, data: unknown) {
    await runAction(
      () => procurementApi.inspectGoodsReceipt(id, data),
      "Goods Receipt inspected.",
      "Failed to inspect goods receipt."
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
    vendors,
    requisitions,
    orders,
    goodsReceipts,
    selectedRequisition,
    selectedOrder,
    selectedGrn,
    isLoading,
    errorMessage,
    fieldErrors,
    successMessage,
    loadData,
    createVendor,
    deactivateVendor,
    createRequisition,
    submitRequisition,
    approveRequisition,
    rejectRequisition,
    returnRequisition,
    createOrder,
    issueOrder,
    cancelOrder,
    closeOrder,
    createGoodsReceipt,
    inspectGoodsReceipt,
    clearMessages,
  };
}
