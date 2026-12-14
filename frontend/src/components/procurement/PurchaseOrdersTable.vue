<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import { ArrowUpRight, Search } from "@lucide/vue";
import type { ListOrdersParams } from "@/api/modules/procurement";
import type { PurchaseOrder } from "@/types/procurement";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

withDefaults(
  defineProps<{
    purchaseOrders: PurchaseOrder[];
    page?: number;
    pageSize?: number;
    totalItems?: number;
    isLoading?: boolean;
  }>(),
  {
    page: 1,
    pageSize: 25,
    totalItems: undefined,
    isLoading: false,
  }
);

const emit = defineEmits<{
  (e: "create-order"): void;
  (e: "edit-order", order: PurchaseOrder): void;
  (e: "issue-order", id: string): void;
  (e: "receive-delivery", order: PurchaseOrder): void;
  (e: "close-order", id: string): void;
  (e: "cancel-order", id: string): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListOrdersParams): void;
  (e: "initialFilters", filters: ListOrdersParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedStatus = useUrlQueryParam("status", "all");

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || selectedStatus.value !== "all"
);

useServerFilters<ListOrdersParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
    status: selectedStatus.value !== "all" ? selectedStatus.value : undefined,
  }),
  immediateSources: [selectedStatus],
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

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

    <div v-if="purchaseOrders.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Purchase Orders"
        :message="
          !hasActiveFilters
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
            <tr
              v-for="o in purchaseOrders"
              :key="o.id"
              class="group/row cursor-pointer"
              @click="handleRowClick($event, () => openOrderDetail(o.id))"
            >
              <td class="code-cell">
                <a
                  :href="`/procurement/orders/${o.id}`"
                  class="inline-flex items-center gap-1 font-bold text-highlighted hover:text-primary no-underline transition-colors"
                  @click.prevent="openOrderDetail(o.id)"
                >
                  <span>{{ o.order_number }}</span>
                  <ArrowUpRight
                    :size="12"
                    class="opacity-40 group-hover/row:opacity-100 group-hover/row:text-primary transition-all"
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
                    v-if="o.status === 'draft' && can('procurement:create_order')"
                    type="button"
                    class="btn btn-secondary btn-xs"
                    @click.stop="emit('edit-order', o)"
                  >
                    Edit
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
                    v-if="o.status === 'issued' && can('procurement:close_order')"
                    type="button"
                    class="btn btn-secondary btn-xs"
                    @click="emit('close-order', o.id)"
                  >
                    Close
                  </button>
                  <button
                    v-if="o.status === 'issued' && can('procurement:cancel_order')"
                    type="button"
                    class="btn btn-soft-danger btn-xs"
                    @click="emit('cancel-order', o.id)"
                  >
                    Cancel
                  </button>
                  <span
                    v-if="
                      !(o.status === 'draft' && (can('procurement:create_order') || can('procurement:issue_order'))) &&
                      !(
                        o.status === 'issued' &&
                        (can('procurement:record_receipt') ||
                          can('procurement:close_order') ||
                          can('procurement:cancel_order'))
                      )
                    "
                    class="text-xs text-dimmed"
                  >
                    —
                  </span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? purchaseOrders.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
