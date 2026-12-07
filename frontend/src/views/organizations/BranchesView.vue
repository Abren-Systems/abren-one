<script setup lang="ts">
import { ref } from "vue";
import { useOrganizations } from "@/composables/useOrganizations";
import type { CreateBranchPayload } from "@/api/modules/organizations";
import PageShell from "@/components/common/PageShell.vue";
import BranchesTable from "@/components/organizations/BranchesTable.vue";
import CreateBranchModal from "@/components/organizations/modals/CreateBranchModal.vue";

const { branches, isLoading, errorMessage, fieldErrors, successMessage, createBranch, clearMessages } =
  useOrganizations("branches");

const showCreate = ref(false);

function openCreate() {
  clearMessages();
  showCreate.value = true;
}

async function handleCreate(payload: CreateBranchPayload) {
  try {
    await createBranch(payload);
    showCreate.value = false;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Branches"
    subtitle="Offices, regional hubs, and headquarters."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="branches.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <BranchesTable
      :branches="branches"
      :is-loading="isLoading"
      @open-create-branch="openCreate"
    />

    <CreateBranchModal
      :open="showCreate"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreate = false"
      @create="handleCreate"
    />
  </PageShell>
</template>
