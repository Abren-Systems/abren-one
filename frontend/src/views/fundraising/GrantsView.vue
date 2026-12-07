<script setup lang="ts">
import { ref } from "vue";
import { useFundraising } from "@/composables/useFundraising";
import type { CreateGrantPayload } from "@/types/fundraising";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import GrantsTable from "@/components/fundraising/GrantsTable.vue";
import CreateGrantModal from "@/components/fundraising/modals/CreateGrantModal.vue";

const {
  donors,
  grants,
  grantsLoaded,
  grantsPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createGrant,
  awardGrant,
  activateGrant,
  closeGrant,
  clearMessages,
} = useFundraising("grants");

const showCreateModal = ref(false);
const grantIdPendingClose = ref<string | null>(null);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

async function handleCreate(payload: CreateGrantPayload) {
  try {
    await createGrant(payload);
    showCreateModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleAward(grantId: string) {
  try {
    await awardGrant(grantId);
  } catch {
    // Handled in composable
  }
}

async function handleActivate(grantId: string) {
  try {
    await activateGrant(grantId);
  } catch {
    // Handled in composable
  }
}

async function confirmClose() {
  if (!grantIdPendingClose.value) return;
  try {
    await closeGrant(grantIdPendingClose.value);
    grantIdPendingClose.value = null;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Grants"
    subtitle="Funding agreements, commitments, and grant lifecycles."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!grantsLoaded && grants.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <GrantsTable
      :grants="grants"
      :page="grantsPagination.page"
      :page-size="grantsPagination.pageSize"
      :total-items="grantsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="grantsPagination.setPage"
      @update:page-size="grantsPagination.setPageSize"
      @filters-change="grantsPagination.setFilters"
      @initial-filters="grantsPagination.initFilters"
      @open-create-grant="openCreateModal"
      @award-grant="handleAward"
      @activate-grant="handleActivate"
      @close-grant="grantIdPendingClose = $event"
    />

    <CreateGrantModal
      :open="showCreateModal"
      :donors="donors"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreateModal = false"
      @create="handleCreate"
    />

    <ModalDialog
      :show="!!grantIdPendingClose"
      title="Close Grant"
      max-width="440px"
      @close="grantIdPendingClose = null"
    >
      <p class="text-sm text-toned leading-relaxed">
        Are you sure you want to close this grant? Closed grants stop accepting new disbursements.
      </p>
      <template #footer>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isLoading"
          @click="grantIdPendingClose = null"
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn btn-danger"
          :disabled="isLoading"
          @click="confirmClose"
        >
          {{ isLoading ? "Closing..." : "Close Grant" }}
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
