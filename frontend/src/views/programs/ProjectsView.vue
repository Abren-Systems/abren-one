<script setup lang="ts">
import { ref } from "vue";
import { parseApiError } from "@/api/client";
import { programsApi } from "@/api/modules/programs";
import { usePrograms } from "@/composables/usePrograms";
import type { CreateProjectPayload, Project, UpdateProjectPayload } from "@/types/program";
import PageShell from "@/components/common/PageShell.vue";
import ProjectsTable from "@/components/programs/ProjectsTable.vue";
import CreateProjectModal from "@/components/programs/modals/CreateProjectModal.vue";
import EditProjectModal from "@/components/programs/modals/EditProjectModal.vue";

const {
  programs,
  projects,
  projectsLoaded,
  projectsPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createProject,
  updateProject,
  clearMessages,
} = usePrograms("projects");

const showCreateModal = ref(false);
const showEditModal = ref(false);
const editingProject = ref<Project | null>(null);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

async function openEditModal(prj: Project) {
  clearMessages();
  try {
    editingProject.value = await programsApi.getProject(prj.id);
    showEditModal.value = true;
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load project details.").message;
  }
}

async function handleCreate(payload: CreateProjectPayload) {
  try {
    await createProject(payload);
    showCreateModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleSaveEdit(id: string, payload: UpdateProjectPayload) {
  try {
    await updateProject(id, payload);
    showEditModal.value = false;
    editingProject.value = null;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Projects"
    subtitle="Deliverable projects and budget currency allocations."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!projectsLoaded && projects.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <ProjectsTable
      :projects="projects"
      :programs="programs"
      :page="projectsPagination.page"
      :page-size="projectsPagination.pageSize"
      :total-items="projectsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="projectsPagination.setPage"
      @update:page-size="projectsPagination.setPageSize"
      @filters-change="projectsPagination.setFilters"
      @initial-filters="projectsPagination.initFilters"
      @open-create-project="openCreateModal"
      @edit-project="openEditModal"
    />

    <CreateProjectModal
      :open="showCreateModal"
      :programs="programs"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreateModal = false"
      @create="handleCreate"
    />

    <EditProjectModal
      :open="showEditModal"
      :project="editingProject"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @save="handleSaveEdit"
    />
  </PageShell>
</template>
