<script setup lang="ts">
import type { TransactionDetail } from "@/types/inventory";

defineProps<{
  show: boolean;
  transaction: TransactionDetail | null;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();
</script>

<template>
  <div
    v-if="show && transaction"
    class="modal-backdrop fixed inset-0 bg-neutral-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4"
  >
    <div
      class="bg-default border border-default rounded-lg p-6 max-w-190 w-full shadow-xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto"
    >
      <div class="flex justify-between items-center">
        <h3 class="m-0 text-lg font-semibold text-highlighted">
          Transaction {{ transaction.transaction_number }}
        </h3>
        <span
          class="inline-block px-2.5 py-1 rounded-full text-xs font-semibold capitalize bg-success-50 text-success-700 border border-success-200"
        >
          {{ transaction.status }}
        </span>
      </div>

      <div class="grid grid-cols-2 gap-3 text-sm text-highlighted">
        <div><strong>Type:</strong> {{ transaction.transaction_type }}</div>
        <div><strong>Date:</strong> {{ transaction.transaction_date }}</div>
        <div v-if="transaction.source_warehouse_name">
          <strong>Source:</strong> {{ transaction.source_warehouse_name }}
        </div>
        <div v-if="transaction.destination_warehouse_name">
          <strong>Destination:</strong> {{ transaction.destination_warehouse_name }}
        </div>
        <div v-if="transaction.donor_name">
          <strong>Party:</strong> {{ transaction.donor_name }}
        </div>
        <div v-if="transaction.reference_document">
          <strong>Reference:</strong> {{ transaction.reference_document }}
        </div>
      </div>

      <h4 class="m-0 text-sm font-semibold text-highlighted">Ledger Entries</h4>
      <div class="overflow-x-auto border border-default rounded-md">
        <table class="data-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Warehouse</th>
              <th>Batch</th>
              <th class="num-col">Quantity</th>
              <th class="num-col">Unit Cost</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entry in transaction.entries" :key="entry.id">
              <td>{{ entry.item_name }} ({{ entry.item_code }})</td>
              <td>{{ entry.warehouse_code }}</td>
              <td>{{ entry.batch_number || "—" }}</td>
              <td
                class="num-col font-mono font-semibold"
                :class="Number(entry.quantity) >= 0 ? 'text-success-600' : 'text-error-600'"
              >
                {{ Number(entry.quantity) >= 0 ? "+" : "" }}{{ entry.quantity }} {{ entry.unit_of_measure }}
              </td>
              <td class="num-col font-mono">${{ entry.unit_cost }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="flex justify-end gap-3 mt-2">
        <button type="button" class="btn btn-secondary" @click="emit('close')">Close</button>
      </div>
    </div>
  </div>
</template>
