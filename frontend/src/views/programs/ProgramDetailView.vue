<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { Calendar, FolderKanban, Pencil } from "@lucide/vue";
import { parseApiError } from "@/api/client";
import { programsApi } from "@/api/modules/programs";
import { usePermissions } from "@/composables/usePermissions";
import { useToastStore } from "@/stores/toast";
import type { Program, Project, ProjectActivity, UpdateProgramPayload } from "@/types/program";
import PageShell from "@/components/common/PageShell.vue";
import DetailTabs, { type DetailTabItem } from "@/components/common/DetailTabs.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import EditProgramModal from "@/components/programs/modals/EditProgramModal.vue";

const route = useRoute();
const toastStore = useToastStore();
const { can } = usePermissions();
const programId = computed(() => String(route.params.id || ""));

const program = ref<Program | null>(null);
const projects = ref<Project[]>([]);
const activities = ref<ProjectActivity[]>([]);
const activeTab = ref("overview");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const showEditModal = ref(false);

const tabs = computed<DetailTabItem[]>(() => [
  { id: "overview", label: "Overview" },
  { id: "projects", label: "Projects", count: projects.value.length },
  { id: "activities", label: "Activities", count: activities.value.length },
]);

const projectMap = computed<Record<string, string>>(() => {
  const map: Record<string, string> = {};
  for (const p of projects.value) map[p.id] = p.name;
  return map;
});

async function loadProgramDetail() {
  if (!programId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const [progRes, projPage, actPage] = await Promise.all([
      programsApi.getProgram(programId.value),
      programsApi.getProjects({ program_id: programId.value, limit: 500 }).catch(() => null),
      programsApi.getProjectActivities({ program_id: programId.value, limit: 500 }).catch(() => null),
    ]);
    program.value = progRes;
    projects.value = Array.isArray(projPage?.results) ? projPage.results : [];
    activities.value = Array.isArray(actPage?.results) ? actPage.results : [];
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load program details.").message;
  } finally {
    isLoading.value = false;
  }
}

async function handleSaveEdit(id: string, payload: UpdateProgramPayload) {
  isLoading.value = true;
  errorMessage.value = null;
  fieldErrors.value = {};
  try {
    await programsApi.updateProgram(id, payload);
    toastStore.success("Program updated successfully.");
    showEditModal.value = false;
    await loadProgramDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to update program.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

watch(programId, loadProgramDetail);
onMounted(loadProgramDetail);
</script>

<template>
  <PageShell
    :title="program?.name || 'Program Details'"
    subtitle="Program portfolio profile, linked projects, and field activities."
    :back-to="{ label: 'Back to Programs', to: '/programs' }"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!program"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <StatusBadge v-if="program" :status="program.status || (program.is_active ? 'active' : 'inactive')" />
    </template>

    <template #actions>
      <button
        v-if="program && can('programs:create')"
        type="button"
        class="btn btn-secondary btn-sm"
        @click="errorMessage = null; fieldErrors = {}; showEditModal = true"
      >
        <Pencil :size="14" aria-hidden="true" />
        <span>Edit Program</span>
      </button>
    </template>

    <div v-if="program" class="flex flex-col gap-5">
      <DetailTabs v-model="activeTab" :tabs="tabs" aria-label="Program detail views" />

      <div v-if="activeTab === 'overview'" class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="card lg:col-span-2 flex flex-col gap-4">
          <h2 class="text-base font-semibold text-highlighted">Strategic Scope</h2>
          <p class="text-sm text-toned leading-relaxed">
            {{ program.description || "No description provided for this program." }}
          </p>
        </div>

        <div class="card flex flex-col gap-4">
          <h2 class="text-base font-semibold text-highlighted">Schedule & Coverage</h2>
          <dl class="flex flex-col gap-3 text-sm">
            <div class="flex items-center justify-between gap-2">
              <dt class="text-muted flex items-center gap-1.5">
                <Calendar :size="14" aria-hidden="true" />
                <span>Window</span>
              </dt>
              <dd class="font-medium text-highlighted tabular-nums">
                {{
                  program.start_date || program.end_date
                    ? `${program.start_date || "—"} to ${program.end_date || "—"}`
                    : "Ongoing"
                }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-2">
              <dt class="text-muted flex items-center gap-1.5">
                <FolderKanban :size="14" aria-hidden="true" />
                <span>Projects</span>
              </dt>
              <dd class="font-semibold text-highlighted tabular-nums">{{ projects.length }}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div v-else-if="activeTab === 'projects'">
        <EmptyState
          v-if="projects.length === 0"
          title="No Linked Projects"
          message="No projects are currently assigned to this strategic program."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Program projects">
          <table class="data-table">
            <thead>
              <tr>
                <th>Project Name</th>
                <th>Description</th>
                <th>Currency</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="prj in projects" :key="prj.id">
                <td>
                  <router-link
                    :to="`/programs/projects/${prj.id}`"
                    class="font-bold text-highlighted hover:text-primary no-underline"
                  >
                    {{ prj.name }}
                  </router-link>
                </td>
                <td class="text-muted">{{ prj.description || "—" }}</td>
                <td class="code-cell">{{ prj.budget_currency }}</td>
                <td><StatusBadge :status="prj.status" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'activities'">
        <EmptyState
          v-if="activities.length === 0"
          title="No Linked Activities"
          message="No operational activities recorded under projects for this program."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Program activities">
          <table class="data-table">
            <thead>
              <tr>
                <th>Activity Name</th>
                <th>Project</th>
                <th>Due Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="act in activities" :key="act.id">
                <td><strong>{{ act.name }}</strong></td>
                <td>{{ projectMap[act.project_id] || "—" }}</td>
                <td class="tabular-nums">{{ act.due_date || "—" }}</td>
                <td><StatusBadge :status="act.status" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <EditProgramModal
      :open="showEditModal"
      :program="program"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @save="handleSaveEdit"
    />
  </PageShell>
</template>
