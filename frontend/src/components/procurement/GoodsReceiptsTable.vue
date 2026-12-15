<script setup lang="ts">
import { computed } from "vue";
import { Search } from "@lucide/vue";
import type { ListGoodsReceiptsParams } from "@/api/modules/procurement";
import type { GoodsReceiptNote } from "@/types/procurement";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

withDefaults(
  defineProps<{
    goodsReceipts: GoodsReceiptNote[];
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
  (e: "view-grn", grn: GoodsReceiptNote): void;
  (e: "inspect-grn", grn: GoodsReceiptNote): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListGoodsReceiptsParams): void;
  (e: "initialFilters", filters: ListGoodsReceiptsParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedState = useUrlQueryParam("status", "all");

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || selectedState.value !== "all"
);

useServerFilters<ListGoodsReceiptsParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
    inspection_state:
      selectedState.value !== "all"
        ? (selectedState.value as ListGoodsReceiptsParams["inspection_state"])
        : undefined,
  }),
  immediateSources: [selectedState],
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

function receiptState(g: GoodsReceiptNote): string {
  if (!g.is_fully_inspected) return "pending_inspection";
  return g.has_rejections ? "partial" : "inspected";
}

const { can } = usePermissions();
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
            placeholder="Search by receipt # or order #..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedState" class="filter-select flex-1" aria-label="Filter by inspection state">
          <option value="all">All States</option>
          <option value="pending_inspection">Pending Inspection</option>
          <option value="inspected">Inspected</option>
          <option value="partial">Partial Rejection</option>
        </select>
      </div>
    </div>

    <div v-if="goodsReceipts.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Goods Receipts"
        :message="
          !hasActiveFilters
            ? 'No goods receipt notes recorded yet. Record deliveries directly from issued purchase orders.'
            : 'No goods receipts match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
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
            <tr
              v-for="g in goodsReceipts"
              :key="g.id"
              class="cursor-pointer"
              @click="handleRowClick($event, () => emit('view-grn', g))"
            >
              <td class="code-cell">
                <button
                  type="button"
                  class="bg-transparent border-0 p-0 font-mono font-bold text-primary hover:underline cursor-pointer text-left"
                  @click="emit('view-grn', g)"
                >
                  {{ g.receipt_number }}
                </button>
              </td>
              <td class="code-cell">{{ g.order_number }}</td>
              <td class="uppercase text-xs font-medium text-muted">{{ g.receipt_type }}</td>
              <td class="tabular-nums">{{ g.received_date }}</td>
              <td>
                <StatusBadge :status="receiptState(g)" />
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

      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? goodsReceipts.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
