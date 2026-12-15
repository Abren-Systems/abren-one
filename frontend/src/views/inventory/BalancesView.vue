<script setup lang="ts">
import { ref } from "vue";
import { useInventory } from "@/composables/useInventory";
import { usePermissions } from "@/composables/usePermissions";
import type {
  ReceivePurchasedStockPayload,
  StockMovementSubmission,
} from "@/types/inventory";
import PageShell from "@/components/common/PageShell.vue";
import StockBalancesTable from "@/components/inventory/StockBalancesTable.vue";
import StockMovementModal from "@/components/inventory/modals/StockMovementModal.vue";
import ReceivePurchaseModal from "@/components/inventory/ReceivePurchaseModal.vue";

const {
  items,
  warehouses,
  balances,
  balancesLoaded,
  balancesPagination,
  reorderAlerts,
  expiringBatches,
  pendingGrns,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  loadPendingGrns,
  recordMovement,
  intakeGrn,
  runReconciliation,
  clearMessages,
} = useInventory("balances");

const { can } = usePermissions();

const showReceiveModal = ref(false);
const showOpeningStockModal = ref(false);

function openOpeningStock() {
  clearMessages();
  showOpeningStockModal.value = true;
}

async function openReceivePurchase() {
  clearMessages();
  await loadPendingGrns();
  showReceiveModal.value = true;
}

async function handleReceiveSubmit(payload: ReceivePurchasedStockPayload) {
  try {
    await intakeGrn(payload);
    showReceiveModal.value = false;
  } catch {
    // Handled by composable
  }
}

async function handleOpeningSubmit(payload: StockMovementSubmission) {
  try {
    await recordMovement(payload.endpoint, payload.data);
    showOpeningStockModal.value = false;
  } catch {
    // Handled by composable
  }
}
</script>

<template>
  <PageShell
    class="inventory-view"
    title="Balances"
    subtitle="Real-time stock on hand, reserved quantities, and reorder thresholds."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!balancesLoaded && balances.length === 0 && warehouses.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <template #title-badges>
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
    </template>

    <template #actions>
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
        @click="openOpeningStock"
      >
        + Opening Stock
      </button>
    </template>

    <StockBalancesTable
      :balances="balances"
      :warehouses="warehouses"
      :page="balancesPagination.page"
      :page-size="balancesPagination.pageSize"
      :total-items="balancesPagination.totalItems"
      :is-loading="isLoading"
      @update:page="balancesPagination.setPage"
      @update:page-size="balancesPagination.setPageSize"
      @filters-change="balancesPagination.setFilters"
      @initial-filters="balancesPagination.initFilters"
    />

    <StockMovementModal
      :show="showOpeningStockModal"
      type="opening"
      :warehouses="warehouses"
      :items="items"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showOpeningStockModal = false"
      @submit="handleOpeningSubmit"
    />

    <ReceivePurchaseModal
      :show="showReceiveModal"
      :pending-grns="pendingGrns"
      :warehouses="warehouses"
      :items="items"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showReceiveModal = false"
      @submit="handleReceiveSubmit"
    />
  </PageShell>
</template>
