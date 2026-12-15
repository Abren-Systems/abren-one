<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { parseApiError } from "@/api/client";
import { organizationsApi, type CreateBranchPayload } from "@/api/modules/organizations";
import { useOrganizations } from "@/composables/useOrganizations";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import type { OrganizationDetail } from "@/types/organization";
import PageShell from "@/components/common/PageShell.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import BranchesTable from "@/components/organizations/BranchesTable.vue";
import CreateBranchModal from "@/components/organizations/modals/CreateBranchModal.vue";

const tenantStore = useTenantStore();
const toastStore = useToastStore();
const currentOrg = ref<OrganizationDetail | null>(null);

async function loadCurrentOrganization() {
  if (!tenantStore.currentOrganizationId) {
    currentOrg.value = null;
    return;
  }
  try {
    const res = await organizationsApi.getCurrentOrganization();
    currentOrg.value = res && res.id && res.name ? res : null;
  } catch (err: unknown) {
    currentOrg.value = null;
    toastStore.error(parseApiError(err, "Failed to load organization profile.").message);
  }
}

watch(() => tenantStore.currentOrganizationId, loadCurrentOrganization);
onMounted(loadCurrentOrganization);

const {
  branches,
  branchesLoaded,
  branchesPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createBranch,
  clearMessages,
} = useOrganizations("branches");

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
    :is-empty="!branchesLoaded && branches.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <div
      v-if="currentOrg"
      class="card mb-4 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <div class="flex items-center gap-3">
        <span class="font-semibold text-highlighted">{{ currentOrg.name }}</span>
        <span class="code-cell text-xs">{{ currentOrg.slug }}</span>
      </div>
      <StatusBadge :status="currentOrg.status || (currentOrg.is_active ? 'active' : 'inactive')" />
    </div>

    <BranchesTable
      :branches="branches"
      :page="branchesPagination.page"
      :page-size="branchesPagination.pageSize"
      :total-items="branchesPagination.totalItems"
      :is-loading="isLoading"
      @update:page="branchesPagination.setPage"
      @update:page-size="branchesPagination.setPageSize"
      @filters-change="branchesPagination.setFilters"
      @initial-filters="branchesPagination.initFilters"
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
