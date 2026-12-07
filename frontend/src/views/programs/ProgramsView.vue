<script setup lang="ts">
import { ref } from "vue";
import { usePrograms } from "@/composables/usePrograms";
import type { CreateProgramPayload } from "@/types/program";
import PageShell from "@/components/common/PageShell.vue";
import ProgramsTable from "@/components/programs/ProgramsTable.vue";
import CreateProgramModal from "@/components/programs/modals/CreateProgramModal.vue";

const {
  programs,
  programsLoaded,
  programsPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createProgram,
  clearMessages,
} = usePrograms("programs");

const showCreateModal = ref(false);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

async function handleCreate(payload: CreateProgramPayload) {
  try {
    await createProgram(payload);
    showCreateModal.value = false;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Programs"
    subtitle="Multi-year programs and strategic initiatives."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!programsLoaded && programs.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <ProgramsTable
      :programs="programs"
      :page="programsPagination.page"
      :page-size="programsPagination.pageSize"
      :total-items="programsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="programsPagination.setPage"
      @update:page-size="programsPagination.setPageSize"
      @filters-change="programsPagination.setFilters"
      @initial-filters="programsPagination.initFilters"
      @open-create-program="openCreateModal"
    />

    <CreateProgramModal
      :open="showCreateModal"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreateModal = false"
      @create="handleCreate"
    />
  </PageShell>
</template>
