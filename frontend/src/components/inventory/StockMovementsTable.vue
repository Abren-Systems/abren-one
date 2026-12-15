<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import {
  ChevronDown,
  PackageCheck,
  Gift,
  PlusCircle,
  ArrowLeftRight,
  PackageMinus,
  SlidersHorizontal,
  Trash2,
} from "@lucide/vue";
import type { ListLedgerEntriesParams } from "@/api/modules/inventory";
import type { StockLedgerEntry, WarehouseSummary } from "@/types/inventory";
import EmptyState from "@/components/common/EmptyState.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

withDefaults(
  defineProps<{
    ledgerEntries: StockLedgerEntry[];
    warehouses: WarehouseSummary[];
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
  (e: "view-transaction", id: string): void;
  (e: "open-receive-purchase"): void;
  (e: "open-opening"): void;
  (e: "open-donation"): void;
  (e: "open-transfer"): void;
  (e: "open-issue"): void;
  (e: "open-adjust"): void;
  (e: "open-write-off"): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListLedgerEntriesParams): void;
  (e: "initialFilters", filters: ListLedgerEntriesParams): void;
}>();

const warehouseFilter = useUrlQueryParam("warehouse", "");
const typeFilter = useUrlQueryParam("type", "");

const hasActiveFilters = computed(
  () => Boolean(warehouseFilter.value) || Boolean(typeFilter.value)
);

useServerFilters<ListLedgerEntriesParams>({
  getFilters: () => ({
    warehouse_id: warehouseFilter.value || undefined,
    transaction_type: typeFilter.value || undefined,
  }),
  immediateSources: [warehouseFilter, typeFilter],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

const showMenu = ref(false);
const menuContainerRef = ref<HTMLElement | null>(null);

const { can } = usePermissions();
const hasAnyMovementPermission = computed(
  () =>
    can("inventory:receive_purchase") ||
    can("inventory:stock_movement") ||
    can("inventory:adjust_stock")
);

function selectAction(action: () => void) {
  showMenu.value = false;
  action();
}

function handleDocumentClick(e: MouseEvent) {
  if (showMenu.value && menuContainerRef.value && !menuContainerRef.value.contains(e.target as Node)) {
    showMenu.value = false;
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === "Escape" && showMenu.value) {
    showMenu.value = false;
  }
}

onMounted(() => {
  document.addEventListener("click", handleDocumentClick);
  window.addEventListener("keydown", handleKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", handleDocumentClick);
  window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <div>
    <div class="toolbar mb-4">
      <div class="search-filters max-w-145">
        <select v-model="warehouseFilter" class="filter-select" aria-label="Filter by warehouse">
          <option value="">All Warehouses</option>
          <option v-for="w in warehouses" :key="w.id" :value="w.id">
            {{ w.name }} ({{ w.code }})
          </option>
        </select>

        <select v-model="typeFilter" class="filter-select" aria-label="Filter by transaction type">
          <option value="">All Types</option>
          <option value="receipt_purchase">Purchase Receipt (GRN)</option>
          <option value="receipt_donation">In-Kind Donation</option>
          <option value="receipt_opening">Opening Stock</option>
          <option value="transfer">Stock Transfer</option>
          <option value="issue">Supply Issuance</option>
          <option value="adjustment_count">Count Adjustment</option>
          <option value="write_off_disposal">Write-Off</option>
        </select>

        <span v-if="ledgerEntries.length > 0" class="text-xs text-muted whitespace-nowrap">
          {{ ledgerEntries.length }} of {{ totalItems ?? ledgerEntries.length }}
        </span>
      </div>

      <div v-if="hasAnyMovementPermission" ref="menuContainerRef" class="relative">
        <button
          type="button"
          class="btn btn-primary btn-sm"
          aria-haspopup="menu"
          :aria-expanded="showMenu"
          @click="showMenu = !showMenu"
        >
          <span>+ Record Movement</span>
          <ChevronDown :size="14" aria-hidden="true" />
        </button>

        <div
          v-if="showMenu"
          role="menu"
          aria-label="Stock movement actions"
          class="absolute right-0 mt-1.5 w-60 rounded-md border border-default bg-default shadow-lg py-1.5 z-30"
        >
          <div class="px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-dimmed">
            Inbound
          </div>
          <button
            v-if="can('inventory:receive_purchase')"
            type="button"
            role="menuitem"
            class="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-highlighted hover:bg-muted bg-transparent border-0 text-left cursor-pointer"
            @click="selectAction(() => emit('open-receive-purchase'))"
          >
            <PackageCheck :size="15" class="text-primary shrink-0" aria-hidden="true" />
            <span>Receive Purchase (GRN)</span>
          </button>
          <button
            v-if="can('inventory:stock_movement')"
            type="button"
            role="menuitem"
            class="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-highlighted hover:bg-muted bg-transparent border-0 text-left cursor-pointer"
            @click="selectAction(() => emit('open-donation'))"
          >
            <Gift :size="15" class="text-success shrink-0" aria-hidden="true" />
            <span>In-Kind Donation</span>
          </button>
          <button
            v-if="can('inventory:stock_movement')"
            type="button"
            role="menuitem"
            class="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-highlighted hover:bg-muted bg-transparent border-0 text-left cursor-pointer"
            @click="selectAction(() => emit('open-opening'))"
          >
            <PlusCircle :size="15" class="text-muted shrink-0" aria-hidden="true" />
            <span>Opening Stock</span>
          </button>

          <template v-if="can('inventory:stock_movement')">
            <div class="my-1 border-t border-default" />
            <div class="px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-dimmed">
              Out &amp; Internal
            </div>
            <button
              type="button"
              role="menuitem"
              class="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-highlighted hover:bg-muted bg-transparent border-0 text-left cursor-pointer"
              @click="selectAction(() => emit('open-issue'))"
            >
              <PackageMinus :size="15" class="text-warning shrink-0" aria-hidden="true" />
              <span>Issue Supplies</span>
            </button>
            <button
              type="button"
              role="menuitem"
              class="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-highlighted hover:bg-muted bg-transparent border-0 text-left cursor-pointer"
              @click="selectAction(() => emit('open-transfer'))"
            >
              <ArrowLeftRight :size="15" class="text-info shrink-0" aria-hidden="true" />
              <span>Transfer Stock</span>
            </button>

            <template v-if="can('inventory:adjust_stock')">
              <div class="my-1 border-t border-default" />
              <div class="px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-dimmed">
                Audit
              </div>
              <button
                type="button"
                role="menuitem"
                class="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-highlighted hover:bg-muted bg-transparent border-0 text-left cursor-pointer"
                @click="selectAction(() => emit('open-adjust'))"
              >
                <SlidersHorizontal :size="15" class="text-muted shrink-0" aria-hidden="true" />
                <span>Count Adjust</span>
              </button>
              <button
                type="button"
                role="menuitem"
                class="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-error-800 hover:bg-error-50 bg-transparent border-0 text-left cursor-pointer"
                @click="selectAction(() => emit('open-write-off'))"
              >
                <Trash2 :size="15" class="text-error shrink-0" aria-hidden="true" />
                <span>Write-Off</span>
              </button>
            </template>
          </template>
        </div>
      </div>
    </div>

    <div v-if="ledgerEntries.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Stock Movements"
        :message="
          !hasActiveFilters
            ? 'No stock ledger movements posted yet. Use Record Movement to log receipts, donations, transfers, or issues.'
            : 'No movements match your selected warehouse or transaction type filter.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Stock movements ledger table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Txn Number</th>
              <th>Type</th>
              <th>Warehouse</th>
              <th>Item</th>
              <th>Batch</th>
              <th class="num-col">Quantity</th>
              <th class="num-col">Unit Cost</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="e in ledgerEntries"
              :key="e.id"
              class="cursor-pointer"
              @click="handleRowClick($event, () => emit('view-transaction', e.transaction_id))"
            >
              <td class="tabular-nums">{{ e.transaction_date }}</td>
              <td class="font-mono">
                <button
                  type="button"
                  class="bg-transparent border-0 p-0 font-mono text-primary underline cursor-pointer text-left"
                  @click="emit('view-transaction', e.transaction_id)"
                >
                  {{ e.transaction_number }}
                </button>
              </td>
              <td>
                <span class="pill-badge capitalize">
                  {{ e.transaction_type.replace(/_/g, " ") }}
                </span>
              </td>
              <td>{{ e.warehouse_code }}</td>
              <td>{{ e.item_name }}</td>
              <td>{{ e.batch_number || "—" }}</td>
              <td
                class="num-col font-mono font-semibold"
                :class="Number(e.quantity) >= 0 ? 'text-success-800' : 'text-error-800'"
              >
                {{ Number(e.quantity) >= 0 ? "+" : "" }}{{ e.quantity }} {{ e.unit_of_measure }}
              </td>
              <td class="num-col font-mono">${{ e.unit_cost }}</td>
              <td>
                <button
                  type="button"
                  class="btn btn-secondary btn-xs"
                  @click="emit('view-transaction', e.transaction_id)"
                >
                  View
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? ledgerEntries.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
