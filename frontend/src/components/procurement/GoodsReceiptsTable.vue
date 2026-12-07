<script setup lang="ts">
import type { GoodsReceiptNote } from "@/types/procurement";
import { usePermissions } from "@/composables/usePermissions";

defineProps<{
  goodsReceipts: GoodsReceiptNote[];
}>();

const emit = defineEmits<{
  (e: "inspect-grn", grn: GoodsReceiptNote): void;
}>();

const { can } = usePermissions();
</script>

<template>
  <div>
    <div class="card table-card" tabindex="0" role="region" aria-label="Goods receipts table">
      <table class="data-table">
        <thead>
          <tr>
            <th>Receipt #</th>
            <th>Order #</th>
            <th>Type</th>
            <th>Date</th>
            <th>Inspection State</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="goodsReceipts.length === 0">
            <td colspan="6" class="text-center text-muted py-8!">No goods receipt notes recorded.</td>
          </tr>
          <tr v-for="g in goodsReceipts" :key="g.id">
            <td class="code-cell"><strong>{{ g.receipt_number }}</strong></td>
            <td>{{ g.order_number }}</td>
            <td>{{ g.receipt_type.toUpperCase() }}</td>
            <td>{{ g.received_date }}</td>
            <td>
              <span
                v-if="g.is_fully_inspected"
                class="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-success-50 text-success-800 border border-success-200"
              >
                {{ g.has_rejections ? "INSPECTED (REJECTIONS)" : "INSPECTED (ACCEPTED)" }}
              </span>
              <span
                v-else
                class="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-warning-50 text-warning-800 border border-warning-200"
              >
                PENDING INSPECTION
              </span>
            </td>
            <td>
              <button
                v-if="!g.is_fully_inspected && can('procurement:inspect_receipt')"
                type="button"
                class="btn btn-primary btn-sm py-1 px-2.5 text-xs"
                @click="emit('inspect-grn', g)"
              >
                Inspect & Reconcile
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
