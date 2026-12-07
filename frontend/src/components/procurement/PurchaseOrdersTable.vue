<script setup lang="ts">
import { useRouter } from "vue-router";
import type { PurchaseOrder } from "@/types/procurement";
import { usePermissions } from "@/composables/usePermissions";

defineProps<{
  purchaseOrders: PurchaseOrder[];
  selectedOrder: PurchaseOrder | null;
}>();

const emit = defineEmits<{
  (e: "create-order"): void;
  (e: "view-order", id: string): void;
  (e: "issue-order", id: string): void;
  (e: "receive-delivery", order: PurchaseOrder): void;
  (e: "close-order", id: string): void;
  (e: "close-detail"): void;
}>();

const statusClasses: Record<string, string> = {
  draft: "bg-warning-50 text-warning-800 border-warning-200",
  issued: "bg-success-50 text-success-800 border-success-200",
  closed: "bg-elevated text-toned border-default",
  cancelled: "bg-error-50 text-error-800 border-error-200",
};

const { can } = usePermissions();
const router = useRouter();

function openOrderDetail(id: string) {
  router?.push(`/procurement/orders/${id}`);
}
</script>

<template>
  <div>
    <div class="toolbar mb-4">
      <div></div>
      <button
        v-if="can('procurement:create_order')"
        type="button"
        class="btn btn-primary btn-sm"
        @click="emit('create-order')"
      >
        + Issue Purchase Order
      </button>
    </div>

    <div class="card table-card" tabindex="0" role="region" aria-label="Purchase orders table">
      <table class="data-table">
        <thead>
          <tr>
            <th>Order #</th>
            <th>Supplier</th>
            <th>Status</th>
            <th>Total Commitment</th>
            <th>Payment Terms</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="purchaseOrders.length === 0">
            <td colspan="6" class="text-center text-muted py-8!">No purchase orders recorded.</td>
          </tr>
          <tr v-for="o in purchaseOrders" :key="o.id">
            <td class="code-cell">
              <a
                :href="`/procurement/orders/${o.id}`"
                class="font-bold text-highlighted hover:text-primary no-underline transition-colors"
                @click.prevent="openOrderDetail(o.id)"
              >
                {{ o.order_number }}
              </a>
            </td>
            <td>{{ o.vendor_name }}</td>
            <td>
              <span
                class="inline-flex px-2 py-0.5 rounded-full border text-xs font-semibold"
                :class="statusClasses[o.status] || 'bg-elevated text-toned border-default'"
              >
                {{ o.status.toUpperCase() }}
              </span>
            </td>
            <td class="font-mono">{{ o.currency }} {{ Number(o.total_amount).toFixed(2) }}</td>
            <td>{{ o.payment_terms || "Standard" }}</td>
            <td>
              <div class="flex gap-1.5">
                <button
                  type="button"
                  class="px-2 py-1 text-xs font-medium rounded-xs border border-default bg-transparent text-highlighted hover:bg-elevated cursor-pointer"
                  @click="emit('view-order', o.id)"
                >
                  Details
                </button>
                <button
                  v-if="o.status === 'draft' && can('procurement:issue_order')"
                  type="button"
                  class="px-2 py-1 text-xs font-semibold rounded-xs border-0 bg-success-700 text-inverted hover:bg-success-800 cursor-pointer"
                  @click="emit('issue-order', o.id)"
                >
                  Issue
                </button>
                <button
                  v-if="o.status === 'issued' && can('procurement:record_receipt')"
                  type="button"
                  class="btn btn-primary btn-sm py-1 px-2 text-xs"
                  @click="emit('receive-delivery', o)"
                >
                  Receive Delivery
                </button>
                <button
                  v-if="o.status === 'issued' && can('procurement:cancel_order')"
                  type="button"
                  class="btn btn-secondary btn-sm py-1 px-2 text-xs"
                  @click="emit('close-order', o.id)"
                >
                  Close
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="selectedOrder" class="card mt-6 p-5">
      <div class="flex justify-between items-center mb-4">
        <div class="flex items-center gap-3">
          <h3 class="m-0 text-base font-semibold text-highlighted">
            PO {{ selectedOrder.order_number }} — {{ selectedOrder.vendor_name }}
          </h3>
          <span
            class="inline-flex px-2 py-0.5 rounded-full border text-xs font-semibold"
            :class="statusClasses[selectedOrder.status] || 'bg-elevated text-toned border-default'"
          >
            {{ selectedOrder.status.toUpperCase() }}
          </span>
        </div>
        <button
          type="button"
          class="bg-transparent border-0 cursor-pointer text-base text-muted hover:text-highlighted"
          @click="emit('close-detail')"
        >
          ✕
        </button>
      </div>
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Ordered</th>
              <th>Unit Price</th>
              <th>Line Total</th>
              <th>Received</th>
              <th>Accepted</th>
              <th>Outstanding</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="it in selectedOrder.items || []" :key="it.id">
              <td>{{ it.description }}</td>
              <td>{{ it.quantity }} {{ it.unit }}</td>
              <td class="font-mono">
                {{ selectedOrder.currency }}
                {{ Number(it.unit_price).toFixed(2) }}
              </td>
              <td class="font-mono">
                {{ selectedOrder.currency }}
                {{ Number(it.line_total).toFixed(2) }}
              </td>
              <td>{{ it.quantity_received || 0 }}</td>
              <td>{{ it.quantity_accepted || 0 }}</td>
              <td>
                <strong>{{ it.quantity_outstanding || 0 }}</strong>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
