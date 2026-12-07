<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import { Search, ArrowUpRight } from "lucide-vue-next";
import type { ListGrantsParams } from "@/api/modules/fundraising";
import type { Grant } from "@/types/fundraising";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

withDefaults(
  defineProps<{
    grants: Grant[];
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
  (e: "openCreateGrant"): void;
  (e: "awardGrant", grantId: string): void;
  (e: "activateGrant", grantId: string): void;
  (e: "closeGrant", grantId: string): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListGrantsParams): void;
  (e: "initialFilters", filters: ListGrantsParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedStatus = useUrlQueryParam("status", "all");

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || selectedStatus.value !== "all"
);

useServerFilters<ListGrantsParams>({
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

function openGrant(id: string) {
  router?.push(`/fundraising/grants/${id}`);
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
            placeholder="Search by title, donor, or reference code..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedStatus" class="filter-select flex-1">
          <option value="all">All Statuses</option>
          <option value="proposed">Proposed</option>
          <option value="awarded">Awarded</option>
          <option value="active">Active</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      <button
        v-if="can('fundraising:create_grant')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateGrant')"
      >
        + New Grant
      </button>
    </div>

    <div v-if="grants.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Grants Found"
        :message="
          !hasActiveFilters
            ? 'No institutional grants recorded yet. Register grant agreements to track funding windows and budgets.'
            : 'No grants match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Grants table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Grant Title</th>
              <th>Donor Supporter</th>
              <th>Reference Code</th>
              <th class="num-col">Total Amount</th>
              <th>Status</th>
              <th class="text-right">Lifecycle Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="g in grants"
              :key="g.id"
              class="group/row cursor-pointer"
              @click="handleRowClick($event, () => openGrant(g.id))"
            >
            <td>
              <a
                :href="`/fundraising/grants/${g.id}`"
                class="inline-flex items-center gap-1.5 font-semibold text-highlighted hover:text-primary no-underline transition-colors"
                @click.prevent="openGrant(g.id)"
              >
                <span>{{ g.title }}</span>
                <ArrowUpRight
                  :size="13"
                  class="opacity-40 group-hover/row:opacity-100 group-hover/row:text-primary transition-all"
                  aria-hidden="true"
                />
              </a>
            </td>
            <td>{{ g.donor_name }}</td>
            <td class="code-cell">{{ g.reference_code }}</td>
            <td class="num-col font-mono font-semibold">
              {{ g.total_amount }} {{ g.currency }}
            </td>
            <td>
              <StatusBadge :status="g.status" />
            </td>
            <td class="text-right whitespace-nowrap">
              <button
                v-if="g.status === 'proposed' && can('fundraising:create_grant')"
                type="button"
                class="btn btn-secondary btn-xs"
                :disabled="isLoading"
                @click="emit('awardGrant', g.id)"
              >
                Award
              </button>
              <button
                v-else-if="g.status === 'awarded' && can('fundraising:create_grant')"
                type="button"
                class="btn btn-soft-success btn-xs"
                :disabled="isLoading"
                @click="emit('activateGrant', g.id)"
              >
                Activate
              </button>
              <button
                v-else-if="g.status === 'active' && can('fundraising:create_grant')"
                type="button"
                class="btn btn-soft-danger btn-xs"
                :disabled="isLoading"
                @click="emit('closeGrant', g.id)"
              >
                Close
              </button>
              <span v-else class="text-muted">—</span>
            </td>
          </tr>
        </tbody>
      </table>
      </div>
      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? grants.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
