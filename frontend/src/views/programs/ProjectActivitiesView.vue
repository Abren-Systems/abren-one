<script setup lang="ts">
import { ref } from "vue";
import { usePrograms } from "@/composables/usePrograms";
import type {
  CreateProjectActivityPayload,
  ProjectActivity,
  UpdateProjectActivityPayload,
} from "@/types/program";
import PageShell from "@/components/common/PageShell.vue";
import ProjectActivitiesTable from "@/components/programs/ProjectActivitiesTable.vue";
import CreateProjectActivityModal from "@/components/programs/modals/CreateProjectActivityModal.vue";
import EditProjectActivityModal from "@/components/programs/modals/EditProjectActivityModal.vue";

const {
  projects,
  projectActivities,
  projectActivitiesLoaded,
  projectActivitiesPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createProjectActivity,
  updateProjectActivity,
  clearMessages,
} = usePrograms("project_activities");

const showCreateModal = ref(false);
const showEditModal = ref(false);
const editingActivity = ref<ProjectActivity | null>(null);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

function openEditModal(act: ProjectActivity) {
  clearMessages();
  editingActivity.value = act;
  showEditModal.value = true;
}

async function handleCreate(payload: CreateProjectActivityPayload) {
  try {
    await createProjectActivity(payload);
    showCreateModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleSaveEdit(id: string, payload: UpdateProjectActivityPayload) {
  try {
    await updateProjectActivity(id, payload);
    showEditModal.value = false;
    editingActivity.value = null;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Activities"
    subtitle="Field tasks, deliverables, and due dates."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!projectActivitiesLoaded && projectActivities.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <ProjectActivitiesTable
      :project-activities="projectActivities"
      :projects="projects"
      :page="projectActivitiesPagination.page"
      :page-size="projectActivitiesPagination.pageSize"
      :total-items="projectActivitiesPagination.totalItems"
      :is-loading="isLoading"
      @update:page="projectActivitiesPagination.setPage"
      @update:page-size="projectActivitiesPagination.setPageSize"
      @filters-change="projectActivitiesPagination.setFilters"
      @initial-filters="projectActivitiesPagination.initFilters"
      @open-create-activity="openCreateModal"
      @edit-activity="openEditModal"
    />

    <CreateProjectActivityModal
      :open="showCreateModal"
      :projects="projects"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreateModal = false"
      @create="handleCreate"
    />

    <EditProjectActivityModal
      :open="showEditModal"
      :activity="editingActivity"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @save="handleSaveEdit"
    />
  </PageShell>
</template>
