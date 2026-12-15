import { ref, watch, onMounted, getCurrentInstance } from "vue";
import { parseApiError } from "@/api/client";
import {
  procurementApi,
  type ListGoodsReceiptsParams,
  type ListOrdersParams,
  type ListRequisitionsParams,
  type ListVendorsParams,
} from "@/api/modules/procurement";
import { usePaginatedList } from "@/composables/useServerPagination";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { useLookupsStore } from "@/stores/lookups";
import { emptyPage } from "@/types/api";
import type {
  CreatePurchaseOrderPayload,
  CreateRequisitionPayload,
  CreateVendorPayload,
  GoodsReceiptNote,
  InspectGoodsReceiptPayload,
  PurchaseOrder,
  PurchaseRequisition,
  RecordGoodsReceiptPayload,
  UpdateDraftPurchaseOrderPayload,
  UpdateDraftRequisitionPayload,
  UpdateVendorPayload,
  Vendor,
} from "@/types/procurement";

export type ProcurementScope = "all" | "requisitions" | "orders" | "receipts" | "vendors";

export function useProcurement(scope: ProcurementScope = "all") {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();
  const lookupsStore = useLookupsStore();

  const vendorLookups = ref<Vendor[]>([]);
  const requisitionLookups = ref<PurchaseRequisition[]>([]);

  const selectedRequisition = ref<PurchaseRequisition | null>(null);
  const selectedOrder = ref<PurchaseOrder | null>(null);
  const selectedGrn = ref<GoodsReceiptNote | null>(null);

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
      const parsed = parseApiError(err, "Failed to load procurement data.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
    },
    onFinally: () => {
      isLoading.value = false;
    },
  };

  const vendorList = usePaginatedList<Vendor, ListVendorsParams>(
    (params) => procurementApi.getVendors(params).catch(() => emptyPage()),
    pageHooks
  );
  const requisitionList = usePaginatedList<PurchaseRequisition, ListRequisitionsParams>(
    (params) => procurementApi.getRequisitions(params).catch(() => emptyPage()),
    pageHooks
  );
  const orderList = usePaginatedList<PurchaseOrder, ListOrdersParams>(
    (params) => procurementApi.getOrders(params).catch(() => emptyPage()),
    pageHooks
  );
  const receiptList = usePaginatedList<GoodsReceiptNote, ListGoodsReceiptsParams>(
    (params) => procurementApi.getGoodsReceipts(params).catch(() => emptyPage()),
    pageHooks
  );

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};

    const needVendorTable = scope === "all" || scope === "vendors";
    const needVendorLookups = scope === "orders";
    const needRequisitionTable = scope === "all" || scope === "requisitions";
    const needRequisitionLookups = scope === "orders";
    const needOrders = scope === "all" || scope === "orders";
    const needReceipts = scope === "all" || scope === "receipts";

    try {
      const [vLookup, rLookup] = await Promise.all([
        needVendorLookups
          ? lookupsStore.resolve("vendors", () =>
              procurementApi
                .getVendors({ limit: 500 })
                .then((r) => r.results)
                .catch(() => [])
            )
          : Promise.resolve(null),
        needRequisitionLookups
          ? lookupsStore.resolve("requisitions", () =>
              procurementApi
                .getRequisitions({ limit: 500 })
                .then((r) => r.results)
                .catch(() => [])
            )
          : Promise.resolve(null),
        needVendorTable ? vendorList.load(true) : Promise.resolve(),
        needRequisitionTable ? requisitionList.load(true) : Promise.resolve(),
        needOrders ? orderList.load(true) : Promise.resolve(),
        needReceipts ? receiptList.load(true) : Promise.resolve(),
      ]);

      if (vLookup !== null) vendorLookups.value = vLookup;
      if (rLookup !== null) requisitionLookups.value = rLookup;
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

  function createVendor(data: CreateVendorPayload) {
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

  function updateVendor(vendorId: string, data: UpdateVendorPayload) {
    return runAction(
      async () => {
        const res = await procurementApi.updateVendor(vendorId, data);
        lookupsStore.invalidate("vendors");
        return res;
      },
      "Vendor updated successfully.",
      "Failed to update vendor.",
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

  function createRequisition(data: CreateRequisitionPayload) {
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

  function updateRequisition(id: string, data: UpdateDraftRequisitionPayload) {
    return runAction(
      async () => {
        const res = await procurementApi.updateRequisition(id, data);
        lookupsStore.invalidate("requisitions");
        return res;
      },
      "Draft requisition updated.",
      "Failed to update requisition.",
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

  function createOrder(data: CreatePurchaseOrderPayload) {
    return runAction(
      () => procurementApi.createOrder(data),
      "Purchase Order created.",
      "Failed to create purchase order."
    );
  }

  function updateOrder(id: string, data: UpdateDraftPurchaseOrderPayload) {
    return runAction(
      () => procurementApi.updateOrder(id, data),
      "Draft purchase order updated.",
      "Failed to update purchase order.",
      true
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

  function createGoodsReceipt(data: RecordGoodsReceiptPayload) {
    return runAction(
      () => procurementApi.createGoodsReceipt(data),
      "Goods Receipt recorded.",
      "Failed to record goods receipt."
    );
  }

  async function inspectGoodsReceipt(id: string, data: InspectGoodsReceiptPayload) {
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
      vendorList.resetPage();
      requisitionList.resetPage();
      orderList.resetPage();
      receiptList.resetPage();
      void loadData();
    }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      void loadData();
    });
  }

  return {
    vendors: scope === "orders" ? vendorLookups : vendorList.items,
    vendorsLoaded: vendorList.hasLoaded,
    vendorsPagination: vendorList.pagination,
    requisitions: scope === "orders" ? requisitionLookups : requisitionList.items,
    requisitionsLoaded: requisitionList.hasLoaded,
    requisitionsPagination: requisitionList.pagination,
    orders: orderList.items,
    ordersLoaded: orderList.hasLoaded,
    ordersPagination: orderList.pagination,
    goodsReceipts: receiptList.items,
    goodsReceiptsLoaded: receiptList.hasLoaded,
    goodsReceiptsPagination: receiptList.pagination,
    selectedRequisition,
    selectedOrder,
    selectedGrn,
    isLoading,
    errorMessage,
    fieldErrors,
    successMessage,
    loadData,
    createVendor,
    updateVendor,
    deactivateVendor,
    createRequisition,
    updateRequisition,
    submitRequisition,
    approveRequisition,
    rejectRequisition,
    returnRequisition,
    createOrder,
    updateOrder,
    issueOrder,
    cancelOrder,
    closeOrder,
    createGoodsReceipt,
    inspectGoodsReceipt,
    clearMessages,
  };
}
