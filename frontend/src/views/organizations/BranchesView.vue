<script setup lang="ts">
import { ref } from "vue";
import { useOrganizations } from "@/composables/useOrganizations";
import type { CreateBranchPayload } from "@/api/modules/organizations";
import PageShell from "@/components/common/PageShell.vue";
import BranchesTable from "@/components/organizations/BranchesTable.vue";
import CreateBranchModal from "@/components/organizations/modals/CreateBranchModal.vue";

const { branches, isLoading, errorMessage, successMessage, createBranch, clearMessages } =
  useOrganizations("branches");

const showCreate = ref(false);

async function handleCreate(payload: CreateBranchPayload) {
  await createBranch(payload);
  showCreate.value = false;
}
</script>

<template>
  <PageShell
    title="Branches"
    subtitle="Operational offices, regional hubs, and headquarters."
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
      @open-create-branch="showCreate = true"
    />

    <CreateBranchModal
      :open="showCreate"
      :is-loading="isLoading"
      @close="showCreate = false"
      @create="handleCreate"
    />
  </PageShell>
</template>
