<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Search } from "lucide-vue-next";
import type { GoodsReceiptNote } from "@/types/procurement";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

const props = defineProps<{
  goodsReceipts: GoodsReceiptNote[];
}>();

const emit = defineEmits<{
  (e: "view-grn", grn: GoodsReceiptNote): void;
  (e: "inspect-grn", grn: GoodsReceiptNote): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedState = useUrlQueryParam("status", "all");
const page = ref(1);
const pageSize = ref(25);

function receiptState(g: GoodsReceiptNote): string {
  if (!g.is_fully_inspected) return "pending_inspection";
  return g.has_rejections ? "partial" : "inspected";
}

const filteredReceipts = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return props.goodsReceipts.filter((g) => {
    const matchesSearch =
      !q ||
      g.receipt_number.toLowerCase().includes(q) ||
      (g.order_number || "").toLowerCase().includes(q);
    const matchesState =
      selectedState.value === "all" || receiptState(g) === selectedState.value;
    return matchesSearch && matchesState;
  });
});

watch([searchQuery, selectedState], () => {
  page.value = 1;
});

const pagedReceipts = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredReceipts.value.slice(start, start + pageSize.value);
});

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

    <div v-if="filteredReceipts.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Goods Receipts"
        :message="
          goodsReceipts.length === 0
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
              v-for="g in pagedReceipts"
              :key="g.id"
              class="cursor-pointer"
              @click="handleRowClick($event, () => emit('view-grn', g))"
            >
              <td class="code-cell">
                <a
                  href="#"
                  class="font-bold text-primary hover:underline"
                  @click.prevent="emit('view-grn', g)"
                >
                  {{ g.receipt_number }}
                </a>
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
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredReceipts.length"
      />
    </div>
  </div>
</template>
