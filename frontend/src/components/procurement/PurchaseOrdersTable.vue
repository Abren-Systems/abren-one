<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ArrowUpRight, Search } from "lucide-vue-next";
import type { PurchaseOrder } from "@/types/procurement";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const props = defineProps<{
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

const searchQuery = useUrlQueryParam("q", "");
const selectedStatus = useUrlQueryParam("status", "all");
const page = ref(1);
const pageSize = ref(25);

const filteredOrders = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return props.purchaseOrders.filter((o) => {
    const matchesSearch =
      !q ||
      o.order_number.toLowerCase().includes(q) ||
      o.vendor_name.toLowerCase().includes(q);
    const matchesStatus = selectedStatus.value === "all" || o.status === selectedStatus.value;
    return matchesSearch && matchesStatus;
  });
});

watch([searchQuery, selectedStatus], () => {
  page.value = 1;
});

const pagedOrders = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredOrders.value.slice(start, start + pageSize.value);
});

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
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-130">
        <div class="search-input-wrap flex-2">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search by order # or vendor..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedStatus" class="filter-select flex-1" aria-label="Filter by status">
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="issued">Issued</option>
          <option value="closed">Closed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>
      <button
        v-if="can('procurement:create_order')"
        type="button"
        class="btn btn-primary btn-sm"
        @click="emit('create-order')"
      >
        + New Order
      </button>
    </div>

    <div v-if="filteredOrders.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Purchase Orders"
        :message="
          purchaseOrders.length === 0
            ? 'No purchase orders created yet. Create an order against a verified vendor.'
            : 'No purchase orders match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Purchase orders table">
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
            <tr v-for="o in pagedOrders" :key="o.id" class="group/row">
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

      <PaginationBar
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredOrders.length"
      />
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
