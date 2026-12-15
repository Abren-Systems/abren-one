<script setup lang="ts">
import { ref } from "vue";
import { parseApiError } from "@/api/client";
import { financeApi } from "@/api/modules/finance";
import { useFinance } from "@/composables/useFinance";
import type { Account, AccountDetail, CreateAccountPayload } from "@/types/finance";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import AccountsTable from "@/components/finance/AccountsTable.vue";
import CreateAccountModal from "@/components/finance/modals/CreateAccountModal.vue";

const {
  accounts,
  accountsLoaded,
  accountsPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createAccount,
  clearMessages,
} = useFinance("accounts");

const showCreateModal = ref(false);
const inspectedAccount = ref<AccountDetail | null>(null);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

async function handleInspect(acc: Account) {
  clearMessages();
  try {
    inspectedAccount.value = await financeApi.getAccount(acc.id);
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load account details.").message;
  }
}

async function handleCreate(payload: CreateAccountPayload) {
  try {
    await createAccount(payload);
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
    :is-empty="!accountsLoaded && accounts.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <AccountsTable
      :accounts="accounts"
      :page="accountsPagination.page"
      :page-size="accountsPagination.pageSize"
      :total-items="accountsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="accountsPagination.setPage"
      @update:page-size="accountsPagination.setPageSize"
      @filters-change="accountsPagination.setFilters"
      @initial-filters="accountsPagination.initFilters"
      @open-create-account="openCreateModal"
      @inspect-account="handleInspect"
    />

    <CreateAccountModal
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
