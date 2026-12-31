<script setup lang="ts">
import { ref } from "vue";
import { X } from "@lucide/vue";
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
  reconciliationReport,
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

    <div
      v-if="reconciliationReport"
      class="card mb-4 flex flex-col gap-3"
      role="region"
      aria-label="Stock reconciliation report"
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 flex-wrap">
          <span
            class="inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-semibold"
            :class="
              reconciliationReport.is_healthy
                ? 'bg-success-50 text-success-800 border-success-200'
                : 'bg-error-50 text-error-800 border-error-200'
            "
          >
            {{ reconciliationReport.is_healthy ? "Reconciled" : "Discrepancies Found" }}
          </span>
          <span class="text-sm text-toned">
            <strong class="tabular-nums">{{ reconciliationReport.total_balances_checked }}</strong>
            balances checked
            <template v-if="reconciliationReport.discrepancies_count > 0">
              · <strong class="tabular-nums">{{ reconciliationReport.discrepancies_count }}</strong> discrepancy(ies)
            </template>
          </span>
        </div>
        <button
          type="button"
          class="btn btn-ghost btn-xs"
          aria-label="Dismiss stock reconciliation report"
          @click="reconciliationReport = null"
        >
          <X :size="14" aria-hidden="true" />
        </button>
      </div>

      <div
        v-if="reconciliationReport.discrepancies.length > 0"
        class="overflow-x-auto border border-default rounded-sm"
      >
        <table class="data-table">
          <thead>
            <tr>
              <th>Warehouse</th>
              <th>Item</th>
              <th class="num-col">On Hand</th>
              <th class="num-col">Ledger Sum</th>
              <th class="num-col">Difference</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(d, idx) in reconciliationReport.discrepancies"
              :key="`${d.warehouse_id}-${d.item_id}-${d.location_id || 'root'}-${d.batch_id || 'none'}-${idx}`"
            >
              <td>{{ d.warehouse_name }}</td>
              <td><strong>{{ d.item_name }}</strong></td>
              <td class="num-col font-mono tabular-nums">{{ d.materialized_quantity }}</td>
              <td class="num-col font-mono tabular-nums">{{ d.ledger_sum_quantity }}</td>
              <td class="num-col font-mono font-bold tabular-nums text-error">{{ d.difference }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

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
