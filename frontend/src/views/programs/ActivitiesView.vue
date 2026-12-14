<script setup lang="ts">
import { ref } from "vue";
import { usePrograms } from "@/composables/usePrograms";
import type { Activity, CreateActivityPayload, UpdateActivityPayload } from "@/types/program";
import PageShell from "@/components/common/PageShell.vue";
import ActivitiesTable from "@/components/programs/ActivitiesTable.vue";
import CreateActivityModal from "@/components/programs/modals/CreateActivityModal.vue";
import EditActivityModal from "@/components/programs/modals/EditActivityModal.vue";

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
  updateActivity,
  clearMessages,
} = usePrograms("activities");

const showCreateModal = ref(false);
const showEditModal = ref(false);
const editingActivity = ref<Activity | null>(null);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

function openEditModal(act: Activity) {
  clearMessages();
  editingActivity.value = act;
  showEditModal.value = true;
}

async function handleCreate(payload: CreateActivityPayload) {
  try {
    await createActivity(payload);
    showCreateModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleSaveEdit(id: string, payload: UpdateActivityPayload) {
  try {
    await updateActivity(id, payload);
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
      @edit-activity="openEditModal"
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

    <EditActivityModal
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
