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
  isLoading,
  errorMessage,
  successMessage,
  loadPendingGrns,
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
      <div class="flex gap-2.5 flex-wrap">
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

    <div v-if="errorMessage" class="alert alert-error" role="alert">
      <span>⚠️</span>
      <div class="flex-1">{{ errorMessage }}</div>
      <button type="button" class="alert-close" @click="clearMessages">✕</button>
    </div>
    <div v-if="successMessage" class="alert alert-success" role="status">
      <span>✅</span>
      <div class="flex-1">{{ successMessage }}</div>
      <button type="button" class="alert-close" @click="clearMessages">✕</button>
    </div>

    <StockBalancesTab
      v-if="section === 'balances'"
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
      @view-item="() => {}"
    />

    <WarehousesTab
      v-else-if="section === 'warehouses'"
      :warehouses="warehouses"
      @create-warehouse="showCreateWarehouseModal = true"
      @add-location="onAddLocation"
      @view-warehouse="() => {}"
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
  </div>
</template>
