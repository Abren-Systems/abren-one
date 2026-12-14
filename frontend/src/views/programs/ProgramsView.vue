<script setup lang="ts">
import { ref } from "vue";
import { parseApiError } from "@/api/client";
import { programsApi } from "@/api/modules/programs";
import { usePrograms } from "@/composables/usePrograms";
import type { CreateProgramPayload, Program, UpdateProgramPayload } from "@/types/program";
import PageShell from "@/components/common/PageShell.vue";
import ProgramsTable from "@/components/programs/ProgramsTable.vue";
import CreateProgramModal from "@/components/programs/modals/CreateProgramModal.vue";
import EditProgramModal from "@/components/programs/modals/EditProgramModal.vue";

const {
  programs,
  programsLoaded,
  programsPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createProgram,
  updateProgram,
  clearMessages,
} = usePrograms("programs");

const showCreateModal = ref(false);
const showEditModal = ref(false);
const editingProgram = ref<Program | null>(null);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

async function openEditModal(prog: Program) {
  clearMessages();
  try {
    editingProgram.value = await programsApi.getProgram(prog.id);
    showEditModal.value = true;
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load program details.").message;
  }
}

async function handleCreate(payload: CreateProgramPayload) {
  try {
    await createProgram(payload);
    showCreateModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleSaveEdit(id: string, payload: UpdateProgramPayload) {
  try {
    await updateProgram(id, payload);
    showEditModal.value = false;
    editingProgram.value = null;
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
      @edit-program="openEditModal"
    />

    <CreateProgramModal
      :open="showCreateModal"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreateModal = false"
      @create="handleCreate"
    />

    <EditProgramModal
      :open="showEditModal"
      :program="editingProgram"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @save="handleSaveEdit"
    />
  </PageShell>
</template>
