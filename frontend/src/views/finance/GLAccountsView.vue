<script setup lang="ts">
import { ref } from "vue";
import { parseApiError } from "@/api/client";
import { financeApi } from "@/api/modules/finance";
import { useFinance } from "@/composables/useFinance";
import type { GLAccount, GLAccountDetail, CreateGLAccountPayload } from "@/types/finance";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import GLAccountsTable from "@/components/finance/GLAccountsTable.vue";
import CreateGLAccountModal from "@/components/finance/modals/CreateGLAccountModal.vue";

const {
  glAccounts,
  glAccountsLoaded,
  glAccountsPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createGLAccount,
  clearMessages,
} = useFinance("gl_accounts");

const showCreateModal = ref(false);
const inspectedAccount = ref<GLAccountDetail | null>(null);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

async function handleInspect(acc: GLAccount) {
  clearMessages();
  try {
    inspectedAccount.value = await financeApi.getGLAccount(acc.id);
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load account details.").message;
  }
}

async function handleCreate(payload: CreateGLAccountPayload) {
  try {
    await createGLAccount(payload);
    showCreateModal.value = false;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Accounts"
    subtitle="Chart of accounts and general ledger classifications."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!glAccountsLoaded && glAccounts.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <GLAccountsTable
      :gl-accounts="glAccounts"
      :page="glAccountsPagination.page"
      :page-size="glAccountsPagination.pageSize"
      :total-items="glAccountsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="glAccountsPagination.setPage"
      @update:page-size="glAccountsPagination.setPageSize"
      @filters-change="glAccountsPagination.setFilters"
      @initial-filters="glAccountsPagination.initFilters"
      @open-create-account="openCreateModal"
      @inspect-account="handleInspect"
    />

    <CreateGLAccountModal
      :open="showCreateModal"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreateModal = false"
      @create="handleCreate"
    />

    <ModalDialog
      :show="Boolean(inspectedAccount)"
      :title="inspectedAccount ? `${inspectedAccount.code} · ${inspectedAccount.name}` : 'Account'"
      max-width="520px"
      @close="inspectedAccount = null"
    >
      <dl v-if="inspectedAccount" class="grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt class="text-xs text-muted">Classification</dt>
          <dd class="font-semibold uppercase text-highlighted mt-0.5">
            {{ inspectedAccount.account_type }}
          </dd>
        </div>
        <div>
          <dt class="text-xs text-muted">Status</dt>
          <dd class="mt-0.5">
            <StatusBadge :status="inspectedAccount.is_active ? 'active' : 'inactive'" />
          </dd>
        </div>
        <div>
          <dt class="text-xs text-muted">Currency</dt>
          <dd class="font-mono text-highlighted mt-0.5">{{ inspectedAccount.currency }}</dd>
        </div>
        <div>
          <dt class="text-xs text-muted">Parent Account</dt>
          <dd class="font-mono text-xs text-toned mt-0.5">
            {{ inspectedAccount.parent_id || "Top-level Account" }}
          </dd>
        </div>
        <div class="col-span-2">
          <dt class="text-xs text-muted">Description</dt>
          <dd class="text-toned mt-0.5">
            {{ inspectedAccount.description || "No description provided." }}
          </dd>
        </div>
      </dl>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="inspectedAccount = null">
          Close
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
