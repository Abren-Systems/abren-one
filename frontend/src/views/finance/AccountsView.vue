<script setup lang="ts">
import { ref } from "vue";
import { useFinance } from "@/composables/useFinance";
import type { CreateAccountPayload } from "@/types/finance";
import PageShell from "@/components/common/PageShell.vue";
import AccountsTable from "@/components/finance/AccountsTable.vue";
import CreateAccountModal from "@/components/finance/modals/CreateAccountModal.vue";

const {
  accounts,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createAccount,
  clearMessages,
} = useFinance("accounts");

const showCreateModal = ref(false);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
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
    :is-empty="accounts.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <AccountsTable
      :accounts="accounts"
      :is-loading="isLoading"
      @open-create-account="openCreateModal"
    />

    <CreateAccountModal
      :open="showCreateModal"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreateModal = false"
      @create="handleCreate"
    />
  </PageShell>
</template>
