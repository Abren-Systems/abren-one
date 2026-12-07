import { ref, watch, onMounted, getCurrentInstance } from "vue";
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
  const successMessage = ref<string | null>(null);

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    isLoading.value = true;
    errorMessage.value = null;

    const needCategories = scope === "all" || scope === "items";
    const needItems = scope === "all" || scope === "items" || scope === "balances" || scope === "movements";
    const needWarehouses = scope === "all" || scope === "warehouses" || scope === "balances" || scope === "movements";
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

      const [catRes, itemRes, whRes, balRes, ledgerRes, alertsRes] =
        await Promise.all([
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
      const error = err as Error;
      errorMessage.value = error.message || "Failed to load inventory data.";
    } finally {
      isLoading.value = false;
    }
  }

  async function loadPendingGrns() {
    try {
      pendingGrns.value = await inventoryApi.getPendingGrns();
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to load pending GRNs.";
    }
  }

  async function fetchItemDetail(id: string) {
    try {
      selectedItem.value = await inventoryApi.getItemDetail(id);
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to fetch item detail.";
    }
  }

  async function fetchWarehouseDetail(id: string) {
    try {
      selectedWarehouse.value = await inventoryApi.getWarehouseDetail(id);
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to fetch warehouse detail.";
    }
  }

  async function fetchTransactionDetail(id: string) {
    try {
      selectedTransaction.value = await inventoryApi.getTransactionDetail(id);
      return selectedTransaction.value;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to fetch transaction detail.";
      return null;
    }
  }

  async function createCategory(data: {
    name: string;
    code: string;
    description?: string;
    parent_id?: string | null;
  }) {
    isLoading.value = true;
    try {
      const res = await inventoryApi.createCategory(data);
      lookupsStore.invalidate("categories");
      successMessage.value = "Category created successfully.";
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to create category.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function createItem(data: {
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
    isLoading.value = true;
    try {
      const res = await inventoryApi.createItem(data);
      lookupsStore.invalidate("items");
      successMessage.value = "Item created successfully.";
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to create item.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function createBatch(
    itemId: string,
    data: {
      batch_number: string;
      manufacture_date?: string;
      expiry_date?: string;
    }
  ) {
    isLoading.value = true;
    try {
      const res = await inventoryApi.createBatch(itemId, data);
      successMessage.value = "Batch registered successfully.";
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to register batch.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function createWarehouse(data: {
    name: string;
    code: string;
    warehouse_type: string;
    address?: string;
  }) {
    isLoading.value = true;
    try {
      const res = await inventoryApi.createWarehouse(data);
      lookupsStore.invalidate("warehouses");
      successMessage.value = "Warehouse created successfully.";
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to create warehouse.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function createLocation(
    warehouseId: string,
    data: { name: string; code: string }
  ) {
    isLoading.value = true;
    try {
      const res = await inventoryApi.createLocation(warehouseId, data);
      successMessage.value = "Location added successfully.";
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to add location.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function recordMovement(type: string, payload: unknown) {
    isLoading.value = true;
    try {
      const res = await inventoryApi.postMovement(type, payload);
      successMessage.value = "Stock movement recorded successfully.";
      await loadData();
      return res;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to record stock movement.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function intakeGrn(payload: unknown) {
    isLoading.value = true;
    try {
      const res = await inventoryApi.postGrnIntake(payload);
      successMessage.value = "Goods receipt stock intake recorded successfully.";
      await loadData();
      await loadPendingGrns();
      return res;
    } catch (err: unknown) {
      const error = err as Error;
      errorMessage.value = error.message || "Failed to record goods receipt intake.";
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  async function runReconciliation() {
    isLoading.value = true;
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
      const error = err as Error;
      errorMessage.value = error.message || "Reconciliation failed.";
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
    successMessage,

    // Actions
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
