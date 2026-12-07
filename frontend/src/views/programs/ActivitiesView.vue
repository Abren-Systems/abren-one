<script setup lang="ts">
import { ref } from "vue";
import { usePrograms } from "@/composables/usePrograms";
import type { CreateActivityPayload } from "@/types/program";
import PageShell from "@/components/common/PageShell.vue";
import ActivitiesTable from "@/components/programs/ActivitiesTable.vue";
import CreateActivityModal from "@/components/programs/modals/CreateActivityModal.vue";

const {
  projects,
  activities,
  activitiesLoaded,
  activitiesPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createActivity,
  clearMessages,
} = usePrograms("activities");

const showCreateModal = ref(false);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

async function handleCreate(payload: CreateActivityPayload) {
  try {
    await createActivity(payload);
    showCreateModal.value = false;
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
    :is-empty="!activitiesLoaded && activities.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <ActivitiesTable
      :activities="activities"
      :projects="projects"
      :page="activitiesPagination.page"
      :page-size="activitiesPagination.pageSize"
      :total-items="activitiesPagination.totalItems"
      :is-loading="isLoading"
      @update:page="activitiesPagination.setPage"
      @update:page-size="activitiesPagination.setPageSize"
      @filters-change="activitiesPagination.setFilters"
      @initial-filters="activitiesPagination.initFilters"
      @open-create-activity="openCreateModal"
    />

    <CreateActivityModal
      :open="showCreateModal"
      :projects="projects"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreateModal = false"
      @create="handleCreate"
    />
  </PageShell>
</template>
