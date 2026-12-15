<script setup lang="ts">
import { computed } from "vue";
import { Search } from "@lucide/vue";
import type { ListGLAccountsParams } from "@/api/modules/finance";
import type { GLAccount } from "@/types/finance";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

withDefaults(
  defineProps<{
    glAccounts: GLAccount[];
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
  (e: "openCreateAccount"): void;
  (e: "inspectAccount", account: GLAccount): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListGLAccountsParams): void;
  (e: "initialFilters", filters: ListGLAccountsParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedType = useUrlQueryParam("type", "all");

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || selectedType.value !== "all"
);

useServerFilters<ListGLAccountsParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
    account_type: selectedType.value !== "all" ? selectedType.value : undefined,
  }),
  immediateSources: [selectedType],
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

const accountTypeClasses: Record<string, string> = {
  asset: "bg-primary-50 text-primary-700 border-primary-200",
  liability: "bg-warning-50 text-warning-800 border-warning-200",
  equity: "bg-secondary-50 text-secondary-700 border-secondary-200",
  revenue: "bg-success-50 text-success-800 border-success-200",
  expense: "bg-error-50 text-error-800 border-error-200",
};

const { can } = usePermissions();
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-120">
        <div class="search-input-wrap">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search by code or name..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedType" class="filter-select">
          <option value="all">All Types</option>
          <option value="asset">Asset (Debit)</option>
          <option value="liability">Liability (Credit)</option>
          <option value="equity">Equity (Credit)</option>
          <option value="revenue">Revenue (Credit)</option>
          <option value="expense">Expense (Debit)</option>
        </select>
      </div>

      <button
        v-if="can('finance:create_account')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateAccount')"
      >
        + New Account
      </button>
    </div>

    <div v-if="glAccounts.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Accounts Found"
        :message="
          !hasActiveFilters
            ? 'The Chart of Accounts is empty. Add your first general ledger account to start recording financial transactions.'
            : 'No accounts match your current search and filter criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Chart of accounts table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Account Name</th>
              <th>Classification</th>
              <th>Currency</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="acc in glAccounts"
              :key="acc.id"
              class="cursor-pointer"
              @click="emit('inspectAccount', acc)"
            >
              <td class="code-cell text-primary">{{ acc.code }}</td>
              <td><strong>{{ acc.name }}</strong></td>
              <td>
                <span
                  class="inline-block px-2 py-0.5 rounded-xs border text-[0.7rem] font-bold tracking-wide"
                  :class="accountTypeClasses[acc.account_type] || 'bg-elevated text-toned border-default'"
                >
                  {{ acc.account_type.toUpperCase() }}
                </span>
              </td>
              <td>{{ acc.currency }}</td>
              <td>
                <StatusBadge :status="acc.is_active ? 'active' : 'inactive'" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? glAccounts.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
