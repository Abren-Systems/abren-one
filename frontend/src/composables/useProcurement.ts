import { ref, watch, onMounted, getCurrentInstance } from "vue";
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
  const successMessage = ref<string | null>(null);

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;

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
      const error = err as Error;
      errorMessage.value = error.message || "Failed to load procurement data.";
    } finally {
      isLoading.value = false;
    }
  }

  async function createVendor(data: unknown) {
    isLoading.value = true;
    try {
      const res = await procurementApi.createVendor(data);
      lookupsStore.invalidate("vendors");
      successMessage.value = "Vendor registered successfully.";
      toastStore.success(successMessage.value);
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to create vendor.";
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function deactivateVendor(vendorId: string) {
    isLoading.value = true;
    try {
      await procurementApi.deactivateVendor(vendorId);
      lookupsStore.invalidate("vendors");
      successMessage.value = "Vendor deactivated.";
      toastStore.success(successMessage.value);
      await loadData();
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to deactivate vendor.";
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function createRequisition(data: unknown) {
    isLoading.value = true;
    try {
      const res = await procurementApi.createRequisition(data);
      lookupsStore.invalidate("requisitions");
      successMessage.value = "Requisition created.";
      toastStore.success(successMessage.value);
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to create requisition.";
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function submitRequisition(id: string) {
    isLoading.value = true;
    try {
      await procurementApi.submitRequisition(id);
      lookupsStore.invalidate("requisitions");
      successMessage.value = "Requisition submitted for approval.";
      await loadData();
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to submit requisition.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function approveRequisition(id: string) {
    isLoading.value = true;
    try {
      await procurementApi.approveRequisition(id);
      lookupsStore.invalidate("requisitions");
      successMessage.value = "Requisition approved.";
      await loadData();
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to approve requisition.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function rejectRequisition(id: string, reason: string) {
    isLoading.value = true;
    try {
      await procurementApi.rejectRequisition(id, reason);
      lookupsStore.invalidate("requisitions");
      successMessage.value = "Requisition rejected.";
      await loadData();
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to reject requisition.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function returnRequisition(id: string) {
    isLoading.value = true;
    try {
      await procurementApi.returnRequisition(id);
      lookupsStore.invalidate("requisitions");
      successMessage.value = "Requisition returned to draft.";
      await loadData();
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to return requisition.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function createOrder(data: unknown) {
    isLoading.value = true;
    try {
      const res = await procurementApi.createOrder(data);
      successMessage.value = "Purchase Order created.";
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to create purchase order.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function issueOrder(id: string) {
    isLoading.value = true;
    try {
      await procurementApi.issueOrder(id);
      successMessage.value = "Purchase Order issued to vendor.";
      await loadData();
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to issue purchase order.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function cancelOrder(id: string, reason: string) {
    isLoading.value = true;
    try {
      await procurementApi.cancelOrder(id, reason);
      successMessage.value = "Purchase Order cancelled.";
      await loadData();
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to cancel purchase order.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function closeOrder(id: string) {
    isLoading.value = true;
    try {
      await procurementApi.closeOrder(id);
      successMessage.value = "Purchase Order closed.";
      await loadData();
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to close purchase order.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function createGoodsReceipt(data: unknown) {
    isLoading.value = true;
    try {
      const res = await procurementApi.createGoodsReceipt(data);
      successMessage.value = "Goods Receipt recorded.";
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to record goods receipt.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function inspectGoodsReceipt(id: string, data: unknown) {
    isLoading.value = true;
    try {
      await procurementApi.inspectGoodsReceipt(id, data);
      successMessage.value = "Goods Receipt inspected.";
      await loadData();
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to inspect goods receipt.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  function clearMessages() {
    errorMessage.value = null;
    successMessage.value = null;
  }

  watch(() => tenantStore.currentOrganizationId, () => {
    loadData();
  });

  if (getCurrentInstance()) {
    onMounted(() => {
      loadData();
    });
  }

  return {
    // State
    vendors,
    requisitions,
    orders,
    goodsReceipts,
    selectedRequisition,
    selectedOrder,
    selectedGrn,
    isLoading,
    errorMessage,
    successMessage,

    // Actions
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
