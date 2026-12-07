<script setup lang="ts">
import { ref, computed } from "vue";
import {
  PackageCheck,
  Gift,
  ArrowLeftRight,
  PackageMinus,
  SlidersHorizontal,
  Trash2,
} from "lucide-vue-next";
import type { StockLedgerEntry, WarehouseSummary } from "@/types/inventory";
import EmptyState from "@/components/common/EmptyState.vue";
import { usePermissions } from "@/composables/usePermissions";

const props = defineProps<{
  ledgerEntries: StockLedgerEntry[];
  warehouses: WarehouseSummary[];
}>();

const emit = defineEmits<{
  (e: "view-transaction", id: string): void;
  (e: "open-receive-purchase"): void;
  (e: "open-donation"): void;
  (e: "open-transfer"): void;
  (e: "open-issue"): void;
  (e: "open-adjust"): void;
  (e: "open-write-off"): void;
}>();

const warehouseFilter = ref("");

const filteredLedger = computed(() => {
  return props.ledgerEntries.filter((e) => {
    return !warehouseFilter.value || e.warehouse_id === warehouseFilter.value;
  });
});

const { can } = usePermissions();
</script>

<template>
  <div>
    <div class="toolbar mb-4">
      <div class="flex gap-4 items-center">
        <select v-model="warehouseFilter" class="filter-select">
          <option value="">All Warehouses</option>
          <option v-for="w in warehouses" :key="w.id" :value="w.id">
            {{ w.name }} ({{ w.code }})
          </option>
        </select>
      </div>
      <div class="flex gap-2 flex-wrap">
        <button
          v-if="can('inventory:receive_purchase')"
          type="button"
          class="btn btn-primary btn-sm"
          @click="emit('open-receive-purchase')"
        >
          <PackageCheck :size="14" aria-hidden="true" />
          <span>Receive Purchase (GRN)</span>
        </button>
        <button
          v-if="can('inventory:stock_movement')"
          type="button"
          class="btn btn-secondary btn-sm"
          @click="emit('open-donation')"
        >
          <Gift :size="14" aria-hidden="true" />
          <span>In-Kind Donation</span>
        </button>
        <button
          v-if="can('inventory:stock_movement')"
          type="button"
          class="btn btn-secondary btn-sm"
          @click="emit('open-transfer')"
        >
          <ArrowLeftRight :size="14" aria-hidden="true" />
          <span>Transfer Stock</span>
        </button>
        <button
          v-if="can('inventory:stock_movement')"
          type="button"
          class="btn btn-secondary btn-sm"
          @click="emit('open-issue')"
        >
          <PackageMinus :size="14" aria-hidden="true" />
          <span>Issue Supplies</span>
        </button>
        <button
          v-if="can('inventory:stock_movement')"
          type="button"
          class="btn btn-secondary btn-sm"
          @click="emit('open-adjust')"
        >
          <SlidersHorizontal :size="14" aria-hidden="true" />
          <span>Count Adjust</span>
        </button>
        <button
          v-if="can('inventory:stock_movement')"
          type="button"
          class="btn btn-secondary btn-sm"
          @click="emit('open-write-off')"
        >
          <Trash2 :size="14" aria-hidden="true" />
          <span>Write-Off</span>
        </button>
      </div>
    </div>

    <div v-if="filteredLedger.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Stock Movements"
        :message="
          ledgerEntries.length === 0
            ? 'No stock ledger movements posted yet. Receive goods or record a transfer, issue, or adjustment above.'
            : 'No movements match your selected warehouse filter.'
        "
      />
    </div>

    <div v-else class="card table-card" tabindex="0" role="region" aria-label="Stock movements ledger table">
      <table class="data-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Txn Number</th>
            <th>Type</th>
            <th>Warehouse</th>
            <th>Item</th>
            <th>Batch</th>
            <th class="num-col">Quantity</th>
            <th class="num-col">Unit Cost</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in filteredLedger" :key="e.id">
            <td class="tabular-nums">{{ e.transaction_date }}</td>
            <td class="font-mono">
              <a
                href="#"
                class="text-primary underline cursor-pointer"
                @click.prevent="emit('view-transaction', e.transaction_id)"
              >
                {{ e.transaction_number }}
              </a>
            </td>
            <td>
              <span class="pill-badge capitalize">
                {{ e.transaction_type.replace(/_/g, " ") }}
              </span>
            </td>
            <td>{{ e.warehouse_code }}</td>
            <td>{{ e.item_name }}</td>
            <td>{{ e.batch_number || "—" }}</td>
            <td
              class="num-col font-mono font-semibold"
              :class="Number(e.quantity) >= 0 ? 'text-success-800' : 'text-error-800'"
            >
              {{ Number(e.quantity) >= 0 ? "+" : "" }}{{ e.quantity }} {{ e.unit_of_measure }}
            </td>
            <td class="num-col font-mono">${{ e.unit_cost }}</td>
            <td>
              <button
                type="button"
                class="btn btn-secondary btn-xs"
                @click="emit('view-transaction', e.transaction_id)"
              >
                View
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
