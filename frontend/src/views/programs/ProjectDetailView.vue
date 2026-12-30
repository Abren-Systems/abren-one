<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { ArrowUpRight, Pencil } from "@lucide/vue";
import { parseApiError } from "@/api/client";
import { programsApi } from "@/api/modules/programs";
import { usePermissions } from "@/composables/usePermissions";
import { useToastStore } from "@/stores/toast";
import type {
  Program,
  ProjectActivity,
  ProjectDetail,
  UpdateProjectPayload,
} from "@/types/program";
import PageShell from "@/components/common/PageShell.vue";
import DetailTabs, { type DetailTabItem } from "@/components/common/DetailTabs.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import EditProjectModal from "@/components/programs/modals/EditProjectModal.vue";

const route = useRoute();
const toastStore = useToastStore();
const { can } = usePermissions();
const projectId = computed(() => String(route.params.id || ""));

const project = ref<ProjectDetail | null>(null);
const parentProgram = ref<Program | null>(null);
const activities = ref<ProjectActivity[]>([]);
const activeTab = ref("overview");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const showEditModal = ref(false);

const tabs = computed<DetailTabItem[]>(() => [
  { id: "overview", label: "Overview" },
  { id: "activities", label: "Activities", count: activities.value.length },
]);

async function loadProjectDetail() {
  if (!projectId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const [projRes, actsPage] = await Promise.all([
      programsApi.getProject(projectId.value),
      programsApi.getProjectActivities({ project_id: projectId.value, limit: 500 }).catch(() => null),
    ]);
    project.value = projRes;
    activities.value = Array.isArray(actsPage?.results) ? actsPage.results : [];
    parentProgram.value = await programsApi.getProgram(projRes.program_id).catch(() => null);
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load project details.").message;
  } finally {
    isLoading.value = false;
  }
}

async function handleSaveEdit(id: string, payload: UpdateProjectPayload) {
  isLoading.value = true;
  errorMessage.value = null;
  fieldErrors.value = {};
  try {
    await programsApi.updateProject(id, payload);
    toastStore.success("Project updated successfully.");
    showEditModal.value = false;
    await loadProjectDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to update project.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

watch(projectId, loadProjectDetail);
onMounted(loadProjectDetail);
</script>

<template>
  <PageShell
    :title="project?.name || 'Project Details'"
    subtitle="Deliverable project profile, parent program link, and assigned field activities."
    :back-to="{ label: 'Back to Projects', to: '/programs/projects' }"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!project"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <div v-if="project" class="flex items-center gap-2 flex-wrap">
        <StatusBadge :status="project.status" />
        <span class="code-cell">{{ project.budget_currency }}</span>
      </div>
    </template>

    <template #actions>
      <button
        v-if="project && can('programs:create')"
        type="button"
        class="btn btn-secondary btn-sm inline-flex items-center gap-1.5"
        @click="errorMessage = null; fieldErrors = {}; showEditModal = true"
      >
        <Pencil :size="14" aria-hidden="true" />
        <span>Edit Project</span>
      </button>
    </template>

    <div v-if="project" class="flex flex-col gap-5">
      <DetailTabs v-model="activeTab" :tabs="tabs" aria-label="Project detail sections" />

      <div v-if="activeTab === 'overview'" class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="card lg:col-span-2 flex flex-col gap-4">
          <h2 class="text-base font-semibold text-highlighted">Scope & Description</h2>
          <p class="text-sm text-toned leading-relaxed">
            {{ project.description || "No description provided for this project." }}
          </p>
        </div>

        <div class="card flex flex-col gap-4">
          <h2 class="text-base font-semibold text-highlighted">Program Context</h2>
          <dl class="flex flex-col gap-3 text-sm">
            <div>
              <dt class="text-xs text-muted">Parent Program</dt>
              <dd class="mt-0.5">
                <router-link
                  :to="`/programs/${project.program_id}`"
                  class="inline-flex items-center gap-1 font-semibold text-highlighted hover:text-primary no-underline"
                >
                  <span>{{ parentProgram?.name || project.program_id }}</span>
                  <ArrowUpRight :size="12" aria-hidden="true" />
                </router-link>
              </dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Budget Currency</dt>
              <dd class="code-cell mt-0.5">{{ project.budget_currency }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Activities</dt>
              <dd class="font-semibold text-highlighted tabular-nums mt-0.5">{{ activities.length }}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div v-else-if="activeTab === 'activities'">
        <EmptyState
          v-if="activities.length === 0"
          title="No Linked Activities"
          message="No field activities have been scheduled under this project yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Project activities">
          <table class="data-table">
            <thead>
              <tr>
                <th>Activity Name</th>
                <th>Due Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="act in activities" :key="act.id">
                <td><strong>{{ act.name }}</strong></td>
                <td class="tabular-nums">{{ act.due_date || "—" }}</td>
                <td><StatusBadge :status="act.status" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <EditProjectModal
      :open="showEditModal"
      :project="project"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @save="handleSaveEdit"
    />
  </PageShell>
</template>
