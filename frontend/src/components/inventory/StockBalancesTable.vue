<script setup lang="ts">
import { ref, computed, watch } from "vue";
import type { StockBalance, WarehouseSummary } from "@/types/inventory";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { useUrlQueryFlag, useUrlQueryParam } from "@/composables/useUrlQuery";

const props = defineProps<{
  balances: StockBalance[];
  warehouses: WarehouseSummary[];
}>();

const warehouseFilter = useUrlQueryParam("warehouse", "");
const lowStockOnly = useUrlQueryFlag("low_stock", false);
const page = ref(1);
const pageSize = ref(25);

const filteredBalances = computed(() => {
  return props.balances.filter((b) => {
    const matchesWh =
      !warehouseFilter.value || b.warehouse_id === warehouseFilter.value;
    const matchesLow = !lowStockOnly.value || b.is_low_stock;
    return matchesWh && matchesLow;
  });
});

watch([warehouseFilter, lowStockOnly], () => {
  page.value = 1;
});

const pagedBalances = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredBalances.value.slice(start, start + pageSize.value);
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

    <div v-if="filteredBalances.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Stock Balances"
        :message="
          balances.length === 0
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
            <tr v-for="b in pagedBalances" :key="b.id">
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
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredBalances.length"
      />
    </div>
  </div>
</template>
