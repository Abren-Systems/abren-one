<script setup lang="ts">
import { computed, inject } from "vue";
import { routerKey } from "vue-router";
import type { GoodsReceiptNote } from "@/types/procurement";
import ModalDialog from "@/components/common/ModalDialog.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import { usePermissions } from "@/composables/usePermissions";

const props = defineProps<{
  show: boolean;
  grn: GoodsReceiptNote | null;
  hideOrderLink?: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "inspect", grn: GoodsReceiptNote): void;
}>();

const router = inject(routerKey, null);
const { can } = usePermissions();

const inspectionStatus = computed(() => {
  if (!props.grn) return "pending";
  if (!props.grn.is_fully_inspected) return "pending_inspection";
  return props.grn.has_rejections ? "partial" : "inspected";
});

function openOrder() {
  if (!props.grn?.purchase_order_id) return;
  emit("close");
  router?.push(`/procurement/orders/${props.grn.purchase_order_id}`);
}
</script>

<template>
  <ModalDialog
    :show="show && !!grn"
    :title="grn ? `Receipt ${grn.receipt_number}` : 'Goods Receipt Details'"
    max-width="760px"
    @close="emit('close')"
  >
    <div v-if="grn" class="flex flex-col gap-5">
      <div class="flex items-start justify-between gap-4 flex-wrap">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-2 text-sm text-highlighted flex-1">
          <div>
            <span class="text-muted block text-xs">Purchase Order</span>
            <a
              v-if="grn.purchase_order_id && !hideOrderLink"
              :href="`/procurement/orders/${grn.purchase_order_id}`"
              class="font-mono font-semibold text-primary hover:underline"
              @click.prevent="openOrder"
            >
              {{ grn.order_number || grn.purchase_order_id }}
            </a>
            <strong v-else class="font-mono">{{ grn.order_number || "—" }}</strong>
          </div>
          <div>
            <span class="text-muted block text-xs">Type</span>
            <strong class="capitalize">{{ grn.receipt_type }}</strong>
          </div>
          <div>
            <span class="text-muted block text-xs">Received Date</span>
            <strong class="tabular-nums">{{ grn.received_date }}</strong>
          </div>
        </div>
        <StatusBadge :status="inspectionStatus" />
      </div>

      <div
        v-if="grn.inspection_notes"
        class="p-3 bg-muted border border-default rounded-md text-sm text-toned"
      >
        <strong class="text-highlighted">Inspection Notes:</strong> {{ grn.inspection_notes }}
      </div>

      <div class="flex flex-col gap-2">
        <h4 class="m-0 text-sm font-semibold text-highlighted">Receipt Line Items</h4>
        <EmptyState
          v-if="!grn.items?.length"
          title="No Line Items"
          message="No line items recorded on this goods receipt."
        />
        <div v-else class="overflow-x-auto border border-default rounded-md">
          <table class="data-table">
            <thead>
              <tr>
                <th>Description</th>
                <th class="num-col">Received</th>
                <th class="num-col">Accepted</th>
                <th class="num-col">Rejected</th>
                <th>State</th>
                <th>Rejection Reason</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in grn.items" :key="item.id">
                <td><strong>{{ item.description || "PO Line Item" }}</strong></td>
                <td class="num-col tabular-nums">{{ item.quantity_received }}</td>
                <td class="num-col tabular-nums text-success-700 font-semibold">
                  {{ item.quantity_accepted }}
                </td>
                <td class="num-col tabular-nums text-error-700 font-semibold">
                  {{ item.quantity_rejected }}
                </td>
                <td>
                  <StatusBadge :status="item.is_inspected ? 'inspected' : 'pending_inspection'" />
                </td>
                <td class="text-muted text-xs">{{ item.rejection_reason || "—" }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn btn-secondary" @click="emit('close')">Close</button>
      <button
        v-if="grn && !grn.is_fully_inspected && can('procurement:inspect_receipt')"
        type="button"
        class="btn btn-primary"
        @click="emit('inspect', grn)"
      >
        Inspect & Reconcile
      </button>
    </template>
  </ModalDialog>
</template>
