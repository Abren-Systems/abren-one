<script setup lang="ts">
import { ref } from "vue";
import { useFundraising } from "@/composables/useFundraising";
import type { CreateDonorPayload } from "@/types/fundraising";
import PageShell from "@/components/common/PageShell.vue";
import DonorsTable from "@/components/fundraising/DonorsTable.vue";
import CreateDonorModal from "@/components/fundraising/modals/CreateDonorModal.vue";

const {
  donors,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createDonor,
  clearMessages,
} = useFundraising("donors");

const showCreateModal = ref(false);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

async function handleCreate(payload: CreateDonorPayload) {
  try {
    await createDonor(payload);
    showCreateModal.value = false;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Donors"
    subtitle="Supporters, institutional partners, and contact records."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="donors.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <DonorsTable
      :donors="donors"
      :is-loading="isLoading"
      @open-create-donor="openCreateModal"
    />

    <CreateDonorModal
      :open="showCreateModal"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreateModal = false"
      @create="handleCreate"
    />
  </PageShell>
</template>
