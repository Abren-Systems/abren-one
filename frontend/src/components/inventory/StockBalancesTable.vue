<script setup lang="ts">
import { ref, computed } from "vue";
import type { StockBalance, WarehouseSummary } from "@/types/inventory";

const props = defineProps<{
  balances: StockBalance[];
  warehouses: WarehouseSummary[];
}>();

const warehouseFilter = ref("");
const lowStockOnly = ref(false);

const filteredBalances = computed(() => {
  return props.balances.filter((b) => {
    const matchesWh =
      !warehouseFilter.value || b.warehouse_id === warehouseFilter.value;
    const matchesLow = !lowStockOnly.value || b.is_low_stock;
    return matchesWh && matchesLow;
  });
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
          <tr v-if="filteredBalances.length === 0">
            <td colspan="10" class="text-center text-muted py-8!">No stock balances found.</td>
          </tr>
          <tr v-for="b in filteredBalances" :key="b.id">
            <td class="code-cell text-primary">{{ b.item_code }}</td>
            <td>{{ b.item_name }}</td>
            <td>{{ b.warehouse_name }}</td>
            <td>{{ b.location_code || "—" }}</td>
            <td>{{ b.batch_number || "—" }}</td>
            <td>{{ b.expiry_date || "—" }}</td>
            <td class="num-col font-mono">{{ b.quantity_on_hand }} {{ b.unit_of_measure }}</td>
            <td class="num-col font-mono">{{ b.quantity_reserved }}</td>
            <td class="num-col font-mono font-bold">{{ b.available_quantity }}</td>
            <td>
              <span
                v-if="b.is_low_stock"
                class="inline-flex px-2 py-0.5 rounded-full border text-xs font-semibold bg-warning-50 text-warning-800 border-warning-200"
              >
                Low Stock
              </span>
              <span
                v-else
                class="inline-flex px-2 py-0.5 rounded-full border text-xs font-semibold bg-success-50 text-success-800 border-success-200"
              >
                Adequate
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
