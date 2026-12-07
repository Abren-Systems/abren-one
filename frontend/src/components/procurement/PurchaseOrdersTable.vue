<script setup lang="ts">
import { useRouter } from "vue-router";
import { ArrowUpRight } from "lucide-vue-next";
import type { PurchaseOrder } from "@/types/procurement";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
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
      <span v-if="purchaseOrders.length > 0" class="text-xs text-muted">
        {{ purchaseOrders.length }} {{ purchaseOrders.length === 1 ? "order" : "orders" }}
      </span>
      <div v-else></div>
      <button
        v-if="can('procurement:create_order')"
        type="button"
        class="btn btn-primary btn-sm"
        @click="emit('create-order')"
      >
        + Issue Purchase Order
      </button>
    </div>

    <div v-if="purchaseOrders.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Purchase Orders"
        message="No purchase orders have been issued yet. Create an order against a verified vendor."
      />
    </div>

    <div v-else class="card table-card" tabindex="0" role="region" aria-label="Purchase orders table">
      <table class="data-table">
        <thead>
          <tr>
            <th>Order #</th>
            <th>Supplier</th>
            <th>Status</th>
            <th class="num-col">Total Commitment</th>
            <th>Payment Terms</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="o in purchaseOrders" :key="o.id" class="group/row">
            <td class="code-cell">
              <a
                :href="`/procurement/orders/${o.id}`"
                class="inline-flex items-center gap-1 font-bold text-highlighted hover:text-primary no-underline transition-colors"
                @click.prevent="openOrderDetail(o.id)"
              >
                <span>{{ o.order_number }}</span>
                <ArrowUpRight
                  :size="12"
                  class="opacity-0 group-hover/row:opacity-100 text-muted transition-opacity"
                  aria-hidden="true"
                />
              </a>
            </td>
            <td>{{ o.vendor_name }}</td>
            <td>
              <StatusBadge :status="o.status" />
            </td>
            <td class="num-col font-mono">{{ o.currency }} {{ Number(o.total_amount).toFixed(2) }}</td>
            <td>{{ o.payment_terms || "Standard" }}</td>
            <td>
              <div class="flex gap-1.5 flex-wrap">
                <button
                  type="button"
                  class="btn btn-secondary btn-xs"
                  @click="emit('view-order', o.id)"
                >
                  Details
                </button>
                <button
                  v-if="o.status === 'draft' && can('procurement:issue_order')"
                  type="button"
                  class="btn btn-soft-success btn-xs"
                  @click="emit('issue-order', o.id)"
                >
                  Issue
                </button>
                <button
                  v-if="o.status === 'issued' && can('procurement:record_receipt')"
                  type="button"
                  class="btn btn-primary btn-xs"
                  @click="emit('receive-delivery', o)"
                >
                  Receive Delivery
                </button>
                <button
                  v-if="o.status === 'issued' && can('procurement:cancel_order')"
                  type="button"
                  class="btn btn-soft-danger btn-xs"
                  @click="emit('close-order', o.id)"
                >
                  Cancel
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
