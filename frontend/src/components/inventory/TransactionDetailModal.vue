<script setup lang="ts">
import type { TransactionDetail } from "@/types/inventory";
import ModalDialog from "@/components/common/ModalDialog.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";

defineProps<{
  show: boolean;
  transaction: TransactionDetail | null;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();
</script>

<template>
  <ModalDialog
    :show="show && !!transaction"
    :title="transaction ? `Transaction ${transaction.transaction_number}` : 'Transaction Details'"
    max-width="760px"
    @close="emit('close')"
  >
    <div v-if="transaction" class="flex flex-col gap-5">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <div class="grid grid-cols-2 gap-x-6 gap-y-2 text-sm text-highlighted flex-1 min-w-60">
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
        <StatusBadge :status="transaction.status" />
      </div>

      <div class="flex flex-col gap-2">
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
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn btn-secondary" @click="emit('close')">Close</button>
    </template>
  </ModalDialog>
</template>
