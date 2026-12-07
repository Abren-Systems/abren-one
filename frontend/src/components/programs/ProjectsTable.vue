<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Search } from "lucide-vue-next";
import type { Program, Project } from "@/types/program";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const props = defineProps<{
  projects: Project[];
  programs: Program[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openCreateProject"): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedProgram = useUrlQueryParam("program", "all");
const page = ref(1);
const pageSize = ref(25);

const programMap = computed(() => {
  const map: Record<string, string> = {};
  for (const p of props.programs) {
    map[p.id] = p.name;
  }
  return map;
});

const filteredProjects = computed(() => {
  return props.projects.filter((prj) => {
    const q = searchQuery.value.toLowerCase();
    const matchesSearch =
      prj.name.toLowerCase().includes(q) ||
      (prj.description && prj.description.toLowerCase().includes(q));
    const matchesProgram =
      selectedProgram.value === "all" || prj.program_id === selectedProgram.value;
    return matchesSearch && matchesProgram;
  });
});

watch([searchQuery, selectedProgram], () => {
  page.value = 1;
});

const pagedProjects = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredProjects.value.slice(start, start + pageSize.value);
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
        + Create Project
      </button>
    </div>

    <div v-if="filteredProjects.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Projects Found"
        :message="
          projects.length === 0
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
            </tr>
          </thead>
          <tbody>
            <tr v-for="prj in pagedProjects" :key="prj.id">
              <td><strong>{{ prj.name }}</strong></td>
              <td>{{ programMap[prj.program_id] || "—" }}</td>
              <td class="code-cell">{{ prj.budget_currency }}</td>
              <td>
                <StatusBadge :status="prj.status" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredProjects.length"
      />
    </div>
  </div>
</template>
