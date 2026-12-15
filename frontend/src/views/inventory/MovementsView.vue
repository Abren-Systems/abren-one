<script setup lang="ts">
import { ref } from "vue";
import { useInventory } from "@/composables/useInventory";
import type {
  ReceivePurchasedStockPayload,
  StockMovementSubmission,
} from "@/types/inventory";
import PageShell from "@/components/common/PageShell.vue";
import StockMovementsTable from "@/components/inventory/StockMovementsTable.vue";
import StockMovementModal, {
  type MovementType,
} from "@/components/inventory/modals/StockMovementModal.vue";
import ReceivePurchaseModal from "@/components/inventory/ReceivePurchaseModal.vue";
import TransactionDetailModal from "@/components/inventory/TransactionDetailModal.vue";

const {
  items,
  warehouses,
  ledgerEntries,
  ledgerEntriesLoaded,
  ledgerEntriesPagination,
  pendingGrns,
  selectedTransaction,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  loadPendingGrns,
  fetchTransactionDetail,
  recordMovement,
  intakeGrn,
  clearMessages,
} = useInventory("movements");

const showReceiveModal = ref(false);
const showMovementModal = ref(false);
const showTransactionModal = ref(false);
const activeMovementType = ref<MovementType>("donation");

function openMovement(type: MovementType) {
  clearMessages();
  activeMovementType.value = type;
  showMovementModal.value = true;
}

async function openReceivePurchase() {
  clearMessages();
  await loadPendingGrns();
  showReceiveModal.value = true;
}

async function handleViewTransaction(id: string) {
  await fetchTransactionDetail(id);
  showTransactionModal.value = true;
}

async function handleReceiveSubmit(payload: ReceivePurchasedStockPayload) {
  try {
    await intakeGrn(payload);
    showReceiveModal.value = false;
  } catch {
    // Handled by composable
  }
}

async function handleMovementSubmit(payload: StockMovementSubmission) {
  try {
    await recordMovement(payload.endpoint, payload.data);
    showMovementModal.value = false;
  } catch {
    // Handled by composable
  }
}
</script>

<template>
  <PageShell
    class="inventory-view"
    title="Movements"
    subtitle="Stock receipts, transfers, issuances, and count adjustments."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!ledgerEntriesLoaded && ledgerEntries.length === 0 && warehouses.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <StockMovementsTable
      :ledger-entries="ledgerEntries"
      :warehouses="warehouses"
      :page="ledgerEntriesPagination.page"
      :page-size="ledgerEntriesPagination.pageSize"
      :total-items="ledgerEntriesPagination.totalItems"
      :is-loading="isLoading"
      @update:page="ledgerEntriesPagination.setPage"
      @update:page-size="ledgerEntriesPagination.setPageSize"
      @filters-change="ledgerEntriesPagination.setFilters"
      @initial-filters="ledgerEntriesPagination.initFilters"
      @view-transaction="handleViewTransaction"
      @open-receive-purchase="openReceivePurchase"
      @open-opening="openMovement('opening')"
      @open-donation="openMovement('donation')"
      @open-transfer="openMovement('transfer')"
      @open-issue="openMovement('issue')"
      @open-adjust="openMovement('adjust')"
      @open-write-off="openMovement('write_off')"
    />

    <StockMovementModal
      :show="showMovementModal"
      :type="activeMovementType"
      :warehouses="warehouses"
      :items="items"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showMovementModal = false"
      @submit="handleMovementSubmit"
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

    <TransactionDetailModal
      :show="showTransactionModal"
      :transaction="selectedTransaction"
      @close="showTransactionModal = false"
    />
  </PageShell>
</template>
