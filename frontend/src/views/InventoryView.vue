<script setup lang="ts">
import { computed, ref } from "vue";
import { useInventory } from "@/composables/useInventory";
import { usePermissions } from "@/composables/usePermissions";
import StockBalancesTab from "@/components/inventory/tabs/StockBalancesTab.vue";
import StockMovementsTab from "@/components/inventory/tabs/StockMovementsTab.vue";
import ItemsCatalogTab from "@/components/inventory/tabs/ItemsCatalogTab.vue";
import WarehousesTab from "@/components/inventory/tabs/WarehousesTab.vue";
import CreateItemModal from "@/components/inventory/modals/CreateItemModal.vue";
import CreateCategoryModal from "@/components/inventory/modals/CreateCategoryModal.vue";
import CreateWarehouseModal from "@/components/inventory/modals/CreateWarehouseModal.vue";
import AddBatchModal from "@/components/inventory/modals/AddBatchModal.vue";
import AddLocationModal from "@/components/inventory/modals/AddLocationModal.vue";
import StockMovementModal, {
  type MovementType,
} from "@/components/inventory/modals/StockMovementModal.vue";
import ReceivePurchaseModal from "@/components/inventory/ReceivePurchaseModal.vue";
import TransactionDetailModal from "@/components/inventory/TransactionDetailModal.vue";
import AlertBanner from "@/components/common/AlertBanner.vue";
import SkeletonLoader from "@/components/common/SkeletonLoader.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";

type Section = "balances" | "movements" | "items" | "warehouses";

const props = withDefaults(
  defineProps<{
    section?: Section;
  }>(),
  {
    section: "balances",
  }
);

const sectionMeta: Record<Section, { title: string; subtitle: string }> = {
  balances: {
    title: "Balances",
    subtitle: "Real-time stock on hand, reserved quantities, and reorder thresholds.",
  },
  movements: {
    title: "Movements",
    subtitle: "Immutable stock ledger transactions, receipts, transfers, and issues.",
  },
  items: {
    title: "Items",
    subtitle: "Master catalog items, categories, and batch/expiry tracking rules.",
  },
  warehouses: {
    title: "Warehouses",
    subtitle: "Storage facilities and internal bin locations.",
  },
};

const currentMeta = computed(() => sectionMeta[props.section]);

const {
  categories,
  items,
  warehouses,
  balances,
  ledgerEntries,
  reorderAlerts,
  expiringBatches,
  pendingGrns,
  selectedTransaction,
  selectedItem,
  selectedWarehouse,
  isLoading,
  errorMessage,
  successMessage,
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
} = useInventory();

const { can } = usePermissions();

const showCreateItemModal = ref(false);
const showCreateCategoryModal = ref(false);
const showCreateWarehouseModal = ref(false);
const showAddBatchModal = ref(false);
const selectedBatchItemId = ref("");
const showAddLocationModal = ref(false);
const selectedWarehouseId = ref("");
const showReceivePurchaseModal = ref(false);
const showTransactionDetailModal = ref(false);
const showItemDetailModal = ref(false);
const showWarehouseDetailModal = ref(false);

const showMovementModal = ref(false);
const activeMovementType = ref<MovementType>("opening");

function openMovement(type: MovementType) {
  activeMovementType.value = type;
  showMovementModal.value = true;
}

async function handleViewTransaction(id: string) {
  await fetchTransactionDetail(id);
  showTransactionDetailModal.value = true;
}

async function handleViewItem(id: string) {
  await fetchItemDetail(id);
  if (selectedItem.value) {
    showItemDetailModal.value = true;
  }
}

async function handleViewWarehouse(id: string) {
  await fetchWarehouseDetail(id);
  if (selectedWarehouse.value) {
    showWarehouseDetailModal.value = true;
  }
}

async function handleReceivePurchaseSubmit(payload: unknown) {
  try {
    await intakeGrn(payload);
    showReceivePurchaseModal.value = false;
  } catch {
    // Error state managed by composable
  }
}

async function handleMovementSubmit(payload: {
  endpoint: string;
  data: Record<string, unknown>;
}) {
  try {
    await recordMovement(payload.endpoint, payload.data);
    showMovementModal.value = false;
  } catch {
    // Error state managed by composable
  }
}

function onAddBatch(itemId: string) {
  selectedBatchItemId.value = itemId;
  showAddBatchModal.value = true;
}

function onAddLocation(warehouseId: string) {
  selectedWarehouseId.value = warehouseId;
  showAddLocationModal.value = true;
}

async function openReceivePurchase() {
  await loadPendingGrns();
  showReceivePurchaseModal.value = true;
}
</script>

<template>
  <div class="inventory-view page-container">
    <header class="page-header items-center">
      <div>
        <div class="flex items-center gap-3 flex-wrap">
          <h1 class="page-title">{{ currentMeta.title }}</h1>
          <span
            v-if="reorderAlerts.length > 0"
            class="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning-50 border border-warning-200 text-warning-800 text-xs font-semibold"
          >
            {{ reorderAlerts.length }} low stock
          </span>
          <span
            v-if="expiringBatches.length > 0"
            class="inline-flex items-center px-2.5 py-0.5 rounded-full bg-error-50 border border-error-200 text-error-800 text-xs font-semibold"
          >
            {{ expiringBatches.length }} expiring (90d)
          </span>
        </div>
        <p class="page-subtitle">{{ currentMeta.subtitle }}</p>
      </div>
      <div v-if="section === 'balances'" class="flex gap-2.5 flex-wrap">
        <button
          v-if="can('inventory:stock_movement')"
          type="button"
          class="btn btn-secondary btn-sm"
          :disabled="isLoading"
          @click="runReconciliation"
        >
          Reconcile Ledger
        </button>
        <button
          v-if="can('inventory:receive_purchase')"
          type="button"
          class="btn btn-secondary btn-sm"
          @click="openReceivePurchase"
        >
          Receive GRN
        </button>
        <button
          v-if="can('inventory:stock_movement')"
          type="button"
          class="btn btn-primary btn-sm"
          @click="openMovement('opening')"
        >
          + Opening Stock
        </button>
      </div>
    </header>

    <AlertBanner
      v-if="errorMessage"
      type="error"
      :message="errorMessage"
      @dismiss="clearMessages"
    />
    <AlertBanner
      v-if="successMessage"
      type="success"
      :message="successMessage"
      @dismiss="clearMessages"
    />

    <div
      v-if="isLoading && balances.length === 0 && items.length === 0 && warehouses.length === 0"
      class="card"
    >
      <SkeletonLoader :rows="4" :header="true" header-width="220px" />
    </div>

    <StockBalancesTab
      v-else-if="section === 'balances'"
      :balances="balances"
      :warehouses="warehouses"
    />

    <StockMovementsTab
      v-else-if="section === 'movements'"
      :ledger-entries="ledgerEntries"
      :warehouses="warehouses"
      @view-transaction="handleViewTransaction"
      @open-receive-purchase="openReceivePurchase"
      @open-donation="openMovement('donation')"
      @open-transfer="openMovement('transfer')"
      @open-issue="openMovement('issue')"
      @open-adjust="openMovement('adjust')"
      @open-write-off="openMovement('write_off')"
    />

    <ItemsCatalogTab
      v-else-if="section === 'items'"
      :items="items"
      :categories="categories"
      @create-item="showCreateItemModal = true"
      @create-category="showCreateCategoryModal = true"
      @add-batch="onAddBatch"
      @view-item="handleViewItem"
    />

    <WarehousesTab
      v-else-if="section === 'warehouses'"
      :warehouses="warehouses"
      @create-warehouse="showCreateWarehouseModal = true"
      @add-location="onAddLocation"
      @view-warehouse="handleViewWarehouse"
    />

    <CreateItemModal
      :show="showCreateItemModal"
      :categories="categories"
      :is-loading="isLoading"
      @close="showCreateItemModal = false"
      @submit="(data) => createItem(data).then(() => (showCreateItemModal = false))"
    />

    <CreateCategoryModal
      :show="showCreateCategoryModal"
      :categories="categories"
      :is-loading="isLoading"
      @close="showCreateCategoryModal = false"
      @submit="(data) => createCategory(data).then(() => (showCreateCategoryModal = false))"
    />

    <CreateWarehouseModal
      :show="showCreateWarehouseModal"
      :is-loading="isLoading"
      @close="showCreateWarehouseModal = false"
      @submit="(data) => createWarehouse(data).then(() => (showCreateWarehouseModal = false))"
    />

    <AddBatchModal
      :show="showAddBatchModal"
      :item-id="selectedBatchItemId"
      :is-loading="isLoading"
      @close="showAddBatchModal = false"
      @submit="(data) => createBatch(data.itemId, data).then(() => (showAddBatchModal = false))"
    />

    <AddLocationModal
      :show="showAddLocationModal"
      :warehouse-id="selectedWarehouseId"
      :is-loading="isLoading"
      @close="showAddLocationModal = false"
      @submit="(data) => createLocation(data.warehouseId, data).then(() => (showAddLocationModal = false))"
    />

    <StockMovementModal
      :show="showMovementModal"
      :type="activeMovementType"
      :warehouses="warehouses"
      :items="items"
      :is-loading="isLoading"
      @close="showMovementModal = false"
      @submit="handleMovementSubmit"
    />

    <ReceivePurchaseModal
      :show="showReceivePurchaseModal"
      :pending-grns="pendingGrns"
      :warehouses="warehouses"
      :items="items"
      :is-loading="isLoading"
      @close="showReceivePurchaseModal = false"
      @submit="handleReceivePurchaseSubmit"
    />

    <TransactionDetailModal
      :show="showTransactionDetailModal"
      :transaction="selectedTransaction"
      @close="showTransactionDetailModal = false"
    />

    <ModalDialog
      :show="showItemDetailModal && !!selectedItem"
      :title="selectedItem ? `${selectedItem.item_code} — ${selectedItem.name}` : 'Item Details'"
      max-width="560px"
      @close="showItemDetailModal = false"
    >
      <div v-if="selectedItem" class="flex flex-col gap-4 text-sm">
        <div class="grid grid-cols-2 gap-3 bg-muted p-4 rounded-md border border-default">
          <div>
            <span class="text-xs text-muted block">Category</span>
            <strong class="text-highlighted">{{ selectedItem.category_name }}</strong>
          </div>
          <div>
            <span class="text-xs text-muted block">Unit / Type</span>
            <strong class="text-highlighted">{{ selectedItem.unit_of_measure }} · {{ selectedItem.item_type }}</strong>
          </div>
          <div>
            <span class="text-xs text-muted block">Reorder Threshold</span>
            <strong class="font-mono text-highlighted">{{ selectedItem.reorder_threshold }}</strong>
          </div>
          <div>
            <span class="text-xs text-muted block">Default Unit Cost</span>
            <strong class="font-mono text-highlighted">{{ selectedItem.default_unit_cost }}</strong>
          </div>
        </div>
        <p v-if="selectedItem.description" class="text-toned">{{ selectedItem.description }}</p>
      </div>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="showItemDetailModal = false">Close</button>
      </template>
    </ModalDialog>

    <ModalDialog
      :show="showWarehouseDetailModal && !!selectedWarehouse"
      :title="selectedWarehouse ? `${selectedWarehouse.name} (${selectedWarehouse.code})` : 'Warehouse Details'"
      max-width="560px"
      @close="showWarehouseDetailModal = false"
    >
      <div v-if="selectedWarehouse" class="flex flex-col gap-4 text-sm">
        <div class="grid grid-cols-2 gap-3 bg-muted p-4 rounded-md border border-default">
          <div>
            <span class="text-xs text-muted block">Type</span>
            <strong class="text-highlighted capitalize">{{ selectedWarehouse.warehouse_type.replace(/_/g, " ") }}</strong>
          </div>
          <div>
            <span class="text-xs text-muted block">Status</span>
            <strong class="text-highlighted">{{ selectedWarehouse.is_active ? "Active" : "Inactive" }}</strong>
          </div>
          <div v-if="selectedWarehouse.address" class="col-span-2">
            <span class="text-xs text-muted block">Address</span>
            <span class="text-toned">{{ selectedWarehouse.address }}</span>
          </div>
        </div>

        <div>
          <h3 class="text-xs font-semibold uppercase tracking-wider text-muted mb-2">
            Internal Locations ({{ selectedWarehouse.locations?.length || 0 }})
          </h3>
          <p v-if="!selectedWarehouse.locations?.length" class="text-xs text-muted">
            No bin or zone locations configured yet.
          </p>
          <ul v-else class="list-none flex flex-col gap-1.5">
            <li
              v-for="loc in selectedWarehouse.locations"
              :key="loc.id"
              class="flex items-center justify-between px-3 py-2 rounded-sm border border-default bg-default"
            >
              <span class="font-medium text-highlighted">{{ loc.name }}</span>
              <span class="code-cell">{{ loc.code }}</span>
            </li>
          </ul>
        </div>
      </div>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="showWarehouseDetailModal = false">Close</button>
      </template>
    </ModalDialog>
  </div>
</template>
