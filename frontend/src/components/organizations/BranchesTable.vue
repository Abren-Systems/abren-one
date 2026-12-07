<script setup lang="ts">
import { computed } from "vue";
import { Search } from "lucide-vue-next";
import type { ListBranchesParams } from "@/api/modules/organizations";
import type { Branch } from "@/types/organization";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

withDefaults(
  defineProps<{
    branches: Branch[];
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
  (e: "openCreateBranch"): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListBranchesParams): void;
  (e: "initialFilters", filters: ListBranchesParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");

const hasActiveFilters = computed(() => Boolean(searchQuery.value.trim()));

useServerFilters<ListBranchesParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
  }),
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

const { can } = usePermissions();
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-105">
        <div class="search-input-wrap">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search branches by name or code..."
            class="search-input search-input--with-icon"
          />
        </div>
      </div>

      <button
        v-if="can('org:create_branch')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateBranch')"
      >
        + New Branch
      </button>
    </div>

    <div v-if="branches.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Branches Found"
        :message="
          !hasActiveFilters
            ? 'No operational branches registered yet. Add branches to represent geographic or operational offices.'
            : 'No branches match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Branches table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Branch Name</th>
              <th>Code</th>
              <th>Headquarters</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="b in branches" :key="b.id">
              <td><strong>{{ b.name }}</strong></td>
              <td class="code-cell">{{ b.code }}</td>
              <td>{{ b.is_headquarters ? "Yes" : "No" }}</td>
              <td>
                <StatusBadge :status="b.is_active ? 'active' : 'inactive'" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? branches.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
