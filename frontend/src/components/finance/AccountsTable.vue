<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Search } from "lucide-vue-next";
import type { Account } from "@/types/finance";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const props = defineProps<{
  accounts: Account[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openCreateAccount"): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedType = useUrlQueryParam("type", "all");
const page = ref(1);
const pageSize = ref(25);

const filteredAccounts = computed(() => {
  return props.accounts.filter((acc) => {
    const matchesSearch =
      acc.code.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      acc.name.toLowerCase().includes(searchQuery.value.toLowerCase());
    const matchesType =
      selectedType.value === "all" || acc.account_type === selectedType.value;
    return matchesSearch && matchesType;
  });
});

watch([searchQuery, selectedType], () => {
  page.value = 1;
});

const pagedAccounts = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredAccounts.value.slice(start, start + pageSize.value);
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

    <div v-if="filteredAccounts.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Accounts Found"
        :message="
          accounts.length === 0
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
            <tr v-for="acc in pagedAccounts" :key="acc.id">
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
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredAccounts.length"
      />
    </div>
  </div>
</template>
