<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import { ArrowUpRight, Search } from "@lucide/vue";
import type { ListProjectsParams } from "@/api/modules/programs";
import type { Program, Project } from "@/types/program";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { handleRowClick } from "@/composables/useRowNavigation";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const router = useRouter();

const props = withDefaults(
  defineProps<{
    projects: Project[];
    programs: Program[];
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
  (e: "openCreateProject"): void;
  (e: "editProject", project: Project): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListProjectsParams): void;
  (e: "initialFilters", filters: ListProjectsParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedProgram = useUrlQueryParam("program", "all");

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || selectedProgram.value !== "all"
);

useServerFilters<ListProjectsParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
    program_id: selectedProgram.value !== "all" ? selectedProgram.value : undefined,
  }),
  immediateSources: [selectedProgram],
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

const programMap = computed(() => {
  const map: Record<string, string> = {};
  for (const p of props.programs) {
    map[p.id] = p.name;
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
            placeholder="Search projects..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedProgram" class="filter-select flex-1">
          <option value="all">All Programs</option>
          <option v-for="p in programs" :key="p.id" :value="p.id">
            {{ p.name }}
          </option>
        </select>
      </div>

      <button
        v-if="can('programs:create')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateProject')"
      >
        + New Project
      </button>
    </div>

    <div v-if="projects.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Projects Found"
        :message="
          !hasActiveFilters
            ? 'No deliverable projects created yet. Projects link operational field work to high-level strategic programs.'
            : 'No projects match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Projects table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Project Name</th>
              <th>Parent Program</th>
              <th>Budget Currency</th>
              <th>Status</th>
              <th v-if="can('programs:create')" class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="prj in projects"
              :key="prj.id"
              class="cursor-pointer"
              @click="handleRowClick($event, () => router.push(`/programs/projects/${prj.id}`))"
            >
              <td>
                <router-link
                  :to="`/programs/projects/${prj.id}`"
                  class="inline-flex items-center gap-1 font-bold text-highlighted hover:text-primary no-underline"
                >
                  <span>{{ prj.name }}</span>
                  <ArrowUpRight :size="12" aria-hidden="true" />
                </router-link>
              </td>
              <td>{{ programMap[prj.program_id] || "—" }}</td>
              <td class="code-cell">{{ prj.budget_currency }}</td>
              <td>
                <StatusBadge :status="prj.status" />
              </td>
              <td v-if="can('programs:create')" class="text-right whitespace-nowrap">
                <button
                  type="button"
                  class="btn btn-secondary btn-xs"
                  :disabled="isLoading"
                  @click="emit('editProject', prj)"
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
        :total-items="totalItems ?? projects.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
