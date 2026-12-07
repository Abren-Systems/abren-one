import { ref, watch, onMounted, getCurrentInstance } from "vue";
import { parseApiError } from "@/api/client";
import { inventoryApi } from "@/api/modules/inventory";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { useLookupsStore } from "@/stores/lookups";
import type {
  ExpiringBatchAlert,
  ItemCategory,
  ItemDetail,
  ItemSummary,
  PendingGRN,
  ReconciliationReport,
  ReorderAlert,
  StockBalance,
  StockLedgerEntry,
  TransactionDetail,
  WarehouseDetail,
  WarehouseSummary,
} from "@/types/inventory";

export type InventoryScope = "all" | "balances" | "movements" | "items" | "warehouses";

export function useInventory(scope: InventoryScope = "all") {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();
  const lookupsStore = useLookupsStore();

  const categories = ref<ItemCategory[]>([]);
  const items = ref<ItemSummary[]>([]);
  const warehouses = ref<WarehouseSummary[]>([]);
  const balances = ref<StockBalance[]>([]);
  const ledgerEntries = ref<StockLedgerEntry[]>([]);
  const reorderAlerts = ref<ReorderAlert[]>([]);
  const expiringBatches = ref<ExpiringBatchAlert[]>([]);
  const pendingGrns = ref<PendingGRN[]>([]);

  const selectedItem = ref<ItemDetail | null>(null);
  const selectedWarehouse = ref<WarehouseDetail | null>(null);
  const selectedTransaction = ref<TransactionDetail | null>(null);
  const reconciliationReport = ref<ReconciliationReport | null>(null);

  const isLoading = ref(false);
  const errorMessage = ref<string | null>(null);
  const fieldErrors = ref<Record<string, string>>({});
  const successMessage = ref<string | null>(null);

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};

    const needCategories = scope === "all" || scope === "items";
    const needItems =
      scope === "all" || scope === "items" || scope === "balances" || scope === "movements";
    const needWarehouses =
      scope === "all" || scope === "warehouses" || scope === "balances" || scope === "movements";
    const needBalances = scope === "all" || scope === "balances";
    const needLedger = scope === "all" || scope === "movements";
    const needAlerts = scope === "all" || scope === "balances";

    try {
      const fetchCategories = inventoryApi.getCategories().then((res) => {
        lookupsStore.set("categories", Array.isArray(res) ? res : []);
        return res;
      });
      const fetchItems =
        scope === "balances" || scope === "movements"
          ? lookupsStore.resolve("items", async () => {
              const res = await inventoryApi.getItems();
              return Array.isArray(res) ? res : [];
            })
          : inventoryApi.getItems().then((res) => {
              lookupsStore.set("items", Array.isArray(res) ? res : []);
              return res;
            });
      const fetchWarehouses =
        scope === "balances" || scope === "movements"
          ? lookupsStore.resolve("warehouses", async () => {
              const res = await inventoryApi.getWarehouses();
              return Array.isArray(res) ? res : [];
            })
          : inventoryApi.getWarehouses().then((res) => {
              lookupsStore.set("warehouses", Array.isArray(res) ? res : []);
              return res;
            });

      const [catRes, itemRes, whRes, balRes, ledgerRes, alertsRes] = await Promise.all([
        needCategories ? fetchCategories : Promise.resolve(null),
        needItems ? fetchItems : Promise.resolve(null),
        needWarehouses ? fetchWarehouses : Promise.resolve(null),
        needBalances ? inventoryApi.getBalances() : Promise.resolve(null),
        needLedger ? inventoryApi.getLedgerEntries() : Promise.resolve(null),
        needAlerts ? inventoryApi.getAlerts() : Promise.resolve(null),
      ]);

      if (catRes !== null) categories.value = Array.isArray(catRes) ? catRes : [];
      if (itemRes !== null) items.value = Array.isArray(itemRes) ? itemRes : [];
      if (whRes !== null) warehouses.value = Array.isArray(whRes) ? whRes : [];
      if (balRes !== null) balances.value = Array.isArray(balRes) ? balRes : [];
      if (ledgerRes !== null) ledgerEntries.value = Array.isArray(ledgerRes) ? ledgerRes : [];
      if (alertsRes !== null) {
        reorderAlerts.value = Array.isArray(alertsRes?.reorder_alerts)
          ? alertsRes.reorder_alerts
          : [];
        expiringBatches.value = Array.isArray(alertsRes?.expiring_batches)
          ? alertsRes.expiring_batches
          : [];
      }
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Failed to load inventory data.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
    } finally {
      isLoading.value = false;
    }
  }

  async function loadPendingGrns() {
    try {
      pendingGrns.value = await inventoryApi.getPendingGrns();
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Failed to load pending GRNs.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
    }
  }

  async function fetchItemDetail(id: string) {
    try {
      selectedItem.value = await inventoryApi.getItemDetail(id);
    } catch (err: unknown) {
      errorMessage.value = parseApiError(err, "Failed to fetch item detail.").message;
    }
  }

  async function fetchWarehouseDetail(id: string) {
    try {
      selectedWarehouse.value = await inventoryApi.getWarehouseDetail(id);
    } catch (err: unknown) {
      errorMessage.value = parseApiError(err, "Failed to fetch warehouse detail.").message;
    }
  }

  async function fetchTransactionDetail(id: string) {
    try {
      selectedTransaction.value = await inventoryApi.getTransactionDetail(id);
      return selectedTransaction.value;
    } catch (err: unknown) {
      errorMessage.value = parseApiError(err, "Failed to fetch transaction detail.").message;
      return null;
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
      await loadData();
      return res;
    } catch (err: unknown) {
      const parsed = parseApiError(err, fallbackError);
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  function createCategory(data: {
    name: string;
    code: string;
    description?: string;
    parent_id?: string | null;
  }) {
    return runMutation(
      async () => {
        const res = await inventoryApi.createCategory(data);
        lookupsStore.invalidate("categories");
        return res;
      },
      "Category created successfully.",
      "Failed to create category."
    );
  }

  function createItem(data: {
    category_id: string;
    item_code: string;
    name: string;
    description?: string;
    unit_of_measure: string;
    item_type: string;
    track_batches: boolean;
    track_expiry: boolean;
    reorder_threshold: string;
    default_unit_cost: string;
  }) {
    return runMutation(
      async () => {
        const res = await inventoryApi.createItem(data);
        lookupsStore.invalidate("items");
        return res;
      },
      "Item created successfully.",
      "Failed to create item."
    );
  }

  function createBatch(
    itemId: string,
    data: {
      batch_number: string;
      manufacture_date?: string;
      expiry_date?: string;
    }
  ) {
    return runMutation(
      () => inventoryApi.createBatch(itemId, data),
      "Batch registered successfully.",
      "Failed to register batch."
    );
  }

  function createWarehouse(data: {
    name: string;
    code: string;
    warehouse_type: string;
    address?: string;
  }) {
    return runMutation(
      async () => {
        const res = await inventoryApi.createWarehouse(data);
        lookupsStore.invalidate("warehouses");
        return res;
      },
      "Warehouse created successfully.",
      "Failed to create warehouse."
    );
  }

  function createLocation(warehouseId: string, data: { name: string; code: string }) {
    return runMutation(
      () => inventoryApi.createLocation(warehouseId, data),
      "Location added successfully.",
      "Failed to add location."
    );
  }

  function recordMovement(type: string, payload: unknown) {
    return runMutation(
      () => inventoryApi.postMovement(type, payload),
      "Stock movement recorded successfully.",
      "Failed to record stock movement."
    );
  }

  function intakeGrn(payload: unknown) {
    return runMutation(
      async () => {
        const res = await inventoryApi.postGrnIntake(payload);
        await loadPendingGrns();
        return res;
      },
      "Goods receipt stock intake recorded successfully.",
      "Failed to record goods receipt intake."
    );
  }

  async function runReconciliation() {
    isLoading.value = true;
    errorMessage.value = null;
    fieldErrors.value = {};
    try {
      const res = await inventoryApi.getReconciliation();
      reconciliationReport.value = res;
      if (res.is_healthy) {
        successMessage.value = `Audit complete: All ${res.total_balances_checked} balances match ledger.`;
        toastStore.success(successMessage.value);
      } else {
        errorMessage.value = `Warning: ${res.discrepancies_count} discrepancies detected.`;
        toastStore.error(errorMessage.value);
      }
      return res;
    } catch (err: unknown) {
      const parsed = parseApiError(err, "Reconciliation failed.");
      errorMessage.value = parsed.message;
      fieldErrors.value = parsed.fieldErrors;
      toastStore.error(errorMessage.value);
      throw err;
    } finally {
      isLoading.value = false;
    }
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
    categories,
    items,
    warehouses,
    balances,
    ledgerEntries,
    reorderAlerts,
    expiringBatches,
    pendingGrns,
    selectedItem,
    selectedWarehouse,
    selectedTransaction,
    reconciliationReport,
    isLoading,
    errorMessage,
    fieldErrors,
    successMessage,
    loadData,
    loadPendingGrns,
    fetchItemDetail,
    fetchWarehouseDetail,
    fetchTransactionDetail,
    createCategory,
    createItem,
    createBatch,
    createWarehouse,
    createLocation,
    recordMovement,
    intakeGrn,
    runReconciliation,
    clearMessages,
  };
}
