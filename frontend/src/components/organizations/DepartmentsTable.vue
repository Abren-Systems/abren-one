<script setup lang="ts">
import { computed } from "vue";
import { Search } from "@lucide/vue";
import type { ListDepartmentsParams } from "@/api/modules/organizations";
import type { Department } from "@/types/organization";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

withDefaults(
  defineProps<{
    departments: Department[];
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
  (e: "openCreateDepartment"): void;
  (e: "inspectDepartment", department: Department): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListDepartmentsParams): void;
  (e: "initialFilters", filters: ListDepartmentsParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const hasActiveFilters = computed(() => Boolean(searchQuery.value.trim()));

useServerFilters<ListDepartmentsParams>({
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
            placeholder="Search departments by name or code..."
            class="search-input search-input--with-icon"
          />
        </div>
      </div>

      <button
        v-if="can('org:create_department')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateDepartment')"
      >
        + New Department
      </button>
    </div>

    <div v-if="departments.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Departments Found"
        :message="
          !hasActiveFilters
            ? 'No functional departments registered yet. Add departments to organize teams and reporting lines.'
            : 'No departments match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Departments table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Department Name</th>
              <th>Code</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="d in departments"
              :key="d.id"
              class="cursor-pointer"
              @click="emit('inspectDepartment', d)"
            >
              <td><strong>{{ d.name }}</strong></td>
              <td class="code-cell">{{ d.code }}</td>
              <td>
                <StatusBadge :status="d.is_active ? 'active' : 'inactive'" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? departments.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
