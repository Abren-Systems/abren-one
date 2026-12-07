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
  isLoading,
  errorMessage,
  successMessage,
  createActivity,
  clearMessages,
} = usePrograms("activities");

const showCreateModal = ref(false);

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
    subtitle="Operational field tasks, deliverables, and due dates."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="activities.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <ActivitiesTable
      :activities="activities"
      :projects="projects"
      :is-loading="isLoading"
      @open-create-activity="showCreateModal = true"
    />

    <CreateActivityModal
      :open="showCreateModal"
      :projects="projects"
      :is-loading="isLoading"
      @close="showCreateModal = false"
      @create="handleCreate"
    />
  </PageShell>
</template>
