<script setup lang="ts">
import { computed } from "vue";
import { Search } from "@lucide/vue";
import type { ListProjectActivitiesParams } from "@/api/modules/programs";
import type { Project, ProjectActivity } from "@/types/program";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const props = withDefaults(
  defineProps<{
    projectActivities: ProjectActivity[];
    projects: Project[];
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
  (e: "openCreateActivity"): void;
  (e: "editActivity", activity: ProjectActivity): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListProjectActivitiesParams): void;
  (e: "initialFilters", filters: ListProjectActivitiesParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedProject = useUrlQueryParam("project", "all");

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || selectedProject.value !== "all"
);

useServerFilters<ListProjectActivitiesParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
    project_id: selectedProject.value !== "all" ? selectedProject.value : undefined,
  }),
  immediateSources: [selectedProject],
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

const projectMap = computed(() => {
  const map: Record<string, string> = {};
  for (const prj of props.projects) {
    map[prj.id] = prj.name;
  }
  return map;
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
            placeholder="Search activities..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedProject" class="filter-select flex-1">
          <option value="all">All Projects</option>
          <option v-for="prj in projects" :key="prj.id" :value="prj.id">
            {{ prj.name }}
          </option>
        </select>
      </div>

      <button
        v-if="can('programs:create')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateActivity')"
      >
        + New Activity
      </button>
    </div>

    <div v-if="projectActivities.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Activities Found"
        :message="
          !hasActiveFilters
            ? 'No operational activities recorded yet. Activities represent concrete tasks and deliverables under projects.'
            : 'No activities match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Activities table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Activity Name</th>
              <th>Parent Project</th>
              <th>Due Date</th>
              <th>Status</th>
              <th v-if="can('programs:create')" class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="act in projectActivities" :key="act.id">
              <td><strong>{{ act.name }}</strong></td>
              <td>{{ projectMap[act.project_id] || "—" }}</td>
              <td>{{ act.due_date || "—" }}</td>
              <td>
                <StatusBadge :status="act.status" />
              </td>
              <td v-if="can('programs:create')" class="text-right whitespace-nowrap">
                <button
                  type="button"
                  class="btn btn-secondary btn-xs"
                  :disabled="isLoading"
                  @click="emit('editActivity', act)"
                >
                  Edit
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? projectActivities.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
