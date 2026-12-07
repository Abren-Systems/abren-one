<script setup lang="ts">
import type { GoodsReceiptNote } from "@/types/procurement";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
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
    <div v-if="goodsReceipts.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Goods Receipts"
        message="No goods receipt notes recorded yet. Record deliveries directly from issued purchase orders."
      />
    </div>

    <div v-else class="card table-card" tabindex="0" role="region" aria-label="Goods receipts table">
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
          <tr v-for="g in goodsReceipts" :key="g.id">
            <td class="code-cell"><strong>{{ g.receipt_number }}</strong></td>
            <td class="code-cell">{{ g.order_number }}</td>
            <td class="uppercase text-xs font-medium text-muted">{{ g.receipt_type }}</td>
            <td class="tabular-nums">{{ g.received_date }}</td>
            <td>
              <StatusBadge
                :status="
                  g.is_fully_inspected
                    ? g.has_rejections
                      ? 'partial'
                      : 'inspected'
                    : 'pending_inspection'
                "
              />
            </td>
            <td>
              <button
                v-if="!g.is_fully_inspected && can('procurement:inspect_receipt')"
                type="button"
                class="btn btn-primary btn-xs"
                @click="emit('inspect-grn', g)"
              >
                Inspect & Reconcile
              </button>
              <span v-else class="text-xs text-dimmed">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
