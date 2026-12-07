<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Search } from "lucide-vue-next";
import type { Activity, Project } from "@/types/program";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const props = defineProps<{
  activities: Activity[];
  projects: Project[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openCreateActivity"): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedProject = useUrlQueryParam("project", "all");
const page = ref(1);
const pageSize = ref(25);

const projectMap = computed(() => {
  const map: Record<string, string> = {};
  for (const prj of props.projects) {
    map[prj.id] = prj.name;
  }
  return map;
});

const filteredActivities = computed(() => {
  return props.activities.filter((act) => {
    const q = searchQuery.value.toLowerCase();
    const matchesSearch = act.name.toLowerCase().includes(q);
    const matchesProject =
      selectedProject.value === "all" || act.project_id === selectedProject.value;
    return matchesSearch && matchesProject;
  });
});

watch([searchQuery, selectedProject], () => {
  page.value = 1;
});

const pagedActivities = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredActivities.value.slice(start, start + pageSize.value);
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
        + Add Activity
      </button>
    </div>

    <div v-if="filteredActivities.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Activities Found"
        :message="
          activities.length === 0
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
            </tr>
          </thead>
          <tbody>
            <tr v-for="act in pagedActivities" :key="act.id">
              <td><strong>{{ act.name }}</strong></td>
              <td>{{ projectMap[act.project_id] || "—" }}</td>
              <td>{{ act.due_date || "—" }}</td>
              <td>
                <StatusBadge :status="act.status" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredActivities.length"
      />
    </div>
  </div>
</template>
