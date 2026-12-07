<script setup lang="ts">
import { computed } from "vue";
import type { ListBalancesParams } from "@/api/modules/inventory";
import type { StockBalance, WarehouseSummary } from "@/types/inventory";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryFlag, useUrlQueryParam } from "@/composables/useUrlQuery";

withDefaults(
  defineProps<{
    balances: StockBalance[];
    warehouses: WarehouseSummary[];
    page?: number;
    pageSize?: number;
    totalItems?: number;
    isLoading?: boolean;
  }>(),
  {
    page: 1,
    pageSize: 25,
    totalItems: undefined,
    isLoading: false,
  }
);

const emit = defineEmits<{
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListBalancesParams): void;
  (e: "initialFilters", filters: ListBalancesParams): void;
}>();

const warehouseFilter = useUrlQueryParam("warehouse", "");
const lowStockOnly = useUrlQueryFlag("low_stock", false);

const hasActiveFilters = computed(
  () => Boolean(warehouseFilter.value) || lowStockOnly.value
);

useServerFilters<ListBalancesParams>({
  getFilters: () => ({
    warehouse_id: warehouseFilter.value || undefined,
    low_stock_only: lowStockOnly.value ? true : undefined,
  }),
  immediateSources: [warehouseFilter, lowStockOnly],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});
</script>

<template>
  <div>
    <div class="toolbar mb-4">
      <div class="flex gap-4 items-center flex-wrap">
        <select v-model="warehouseFilter" class="filter-select">
          <option value="">All Warehouses</option>
          <option v-for="w in warehouses" :key="w.id" :value="w.id">
            {{ w.name }} ({{ w.code }})
          </option>
        </select>
        <label class="inline-flex items-center gap-1.5 text-sm text-muted cursor-pointer">
          <input v-model="lowStockOnly" type="checkbox" />
          <span>Low Stock Alerts Only</span>
        </label>
      </div>
    </div>

    <div v-if="balances.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Stock Balances"
        :message="
          !hasActiveFilters
            ? 'No warehouse stock balances recorded yet. Record opening stock or receive a purchase order to populate balances.'
            : 'No balances match your current warehouse or alert filter.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Stock balances table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Item Code</th>
              <th>Item Name</th>
              <th>Warehouse</th>
              <th>Location</th>
              <th>Batch / Lot</th>
              <th>Expiry</th>
              <th class="num-col">On Hand</th>
              <th class="num-col">Reserved</th>
              <th class="num-col">Available</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="b in balances" :key="b.id">
              <td class="code-cell text-primary">{{ b.item_code }}</td>
              <td>{{ b.item_name }}</td>
              <td>{{ b.warehouse_name }}</td>
              <td>{{ b.location_code || "—" }}</td>
              <td>{{ b.batch_number || "—" }}</td>
              <td class="tabular-nums">{{ b.expiry_date || "—" }}</td>
              <td class="num-col font-mono">{{ b.quantity_on_hand }} {{ b.unit_of_measure }}</td>
              <td class="num-col font-mono">{{ b.quantity_reserved }}</td>
              <td class="num-col font-mono font-bold">{{ b.available_quantity }}</td>
              <td>
                <StatusBadge :status="b.is_low_stock ? 'low_stock' : 'adequate'" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? balances.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
