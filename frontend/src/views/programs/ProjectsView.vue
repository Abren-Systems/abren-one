<script setup lang="ts">
import { ref } from "vue";
import { usePrograms } from "@/composables/usePrograms";
import type { CreateProjectPayload } from "@/types/program";
import PageShell from "@/components/common/PageShell.vue";
import ProjectsTable from "@/components/programs/ProjectsTable.vue";
import CreateProjectModal from "@/components/programs/modals/CreateProjectModal.vue";

const {
  programs,
  projects,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createProject,
  clearMessages,
} = usePrograms("projects");

const showCreateModal = ref(false);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

async function handleCreate(payload: CreateProjectPayload) {
  try {
    await createProject(payload);
    showCreateModal.value = false;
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
    :is-empty="projects.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <ProjectsTable
      :projects="projects"
      :programs="programs"
      :is-loading="isLoading"
      @open-create-project="openCreateModal"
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
  </PageShell>
</template>
