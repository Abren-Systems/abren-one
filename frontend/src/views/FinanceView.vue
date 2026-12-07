<script setup lang="ts">
import { computed, ref } from "vue";
import { useFinance } from "@/composables/useFinance";
import type {
  CreateAccountPayload,
  CreateJournalEntryPayload,
  JournalEntry,
} from "@/types/finance";
import LoadingSpinner from "@/components/common/LoadingSpinner.vue";
import AccountsTab from "@/components/finance/tabs/AccountsTab.vue";
import JournalEntriesTab from "@/components/finance/tabs/JournalEntriesTab.vue";
import TrialBalanceTab from "@/components/finance/tabs/TrialBalanceTab.vue";
import CreateAccountModal from "@/components/finance/modals/CreateAccountModal.vue";
import CreateJournalEntryModal from "@/components/finance/modals/CreateJournalEntryModal.vue";
import ReverseJournalEntryModal from "@/components/finance/modals/ReverseJournalEntryModal.vue";

type Section = "accounts" | "entries" | "trial_balance";

const props = withDefaults(
  defineProps<{
    section?: Section;
  }>(),
  {
    section: "accounts",
  }
);

const sectionMeta: Record<Section, { title: string; subtitle: string }> = {
  accounts: {
    title: "Accounts",
    subtitle: "Chart of accounts and general ledger classifications.",
  },
  entries: {
    title: "Journal",
    subtitle: "Double-entry journal records, postings, and reversals.",
  },
  trial_balance: {
    title: "Trial Balance",
    subtitle: "Authoritative posted debits and credits across all active accounts.",
  },
};

const currentMeta = computed(() => sectionMeta[props.section]);

const {
  accounts,
  journalEntries,
  trialBalance,
  isLoading,
  errorMessage,
  successMessage,
  createAccount,
  createJournalEntry,
  postJournalEntry,
  reverseJournalEntry,
  clearMessages,
} = useFinance();

const showCreateAccountModal = ref(false);
const showCreateEntryModal = ref(false);
const showReverseModal = ref(false);
const entryToReverse = ref<JournalEntry | null>(null);

async function handleCreateAccount(payload: CreateAccountPayload) {
  try {
    await createAccount(payload);
    showCreateAccountModal.value = false;
  } catch {
    // Error is already captured in composable errorMessage
  }
}

async function handleCreateEntry(payload: CreateJournalEntryPayload) {
  try {
    await createJournalEntry(payload);
    showCreateEntryModal.value = false;
  } catch {
    // Error is already captured in composable errorMessage
  }
}

async function handlePostEntry(entryId: string) {
  try {
    await postJournalEntry(entryId);
  } catch {
    // Handled in composable
  }
}

function handleOpenReverse(entry: JournalEntry) {
  entryToReverse.value = entry;
  showReverseModal.value = true;
}

async function handleConfirmReverse(entryId: string, reason: string) {
  try {
    await reverseJournalEntry(entryId, reason);
    showReverseModal.value = false;
    entryToReverse.value = null;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <div class="page-container">
    <header class="page-header items-center">
      <div>
        <h1 class="page-title">{{ currentMeta.title }}</h1>
        <p class="page-subtitle">{{ currentMeta.subtitle }}</p>
      </div>
      <div
        v-if="trialBalance && section === 'trial_balance'"
        class="inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold"
        :class="
          trialBalance.is_balanced
            ? 'bg-success-50 text-success-800 border-success-200'
            : 'bg-error-50 text-error-800 border-error-200'
        "
      >
        <span class="size-1.5 rounded-full bg-current"></span>
        <span>{{ trialBalance.is_balanced ? "Balanced" : "Unbalanced" }}</span>
      </div>
    </header>

    <div v-if="errorMessage" class="alert alert-error" role="alert">
      <span>{{ errorMessage }}</span>
      <button type="button" class="alert-close" @click="clearMessages">✕</button>
    </div>
    <div v-if="successMessage" class="alert alert-success" role="status">
      <span>{{ successMessage }}</span>
      <button type="button" class="alert-close" @click="clearMessages">✕</button>
    </div>

    <main>
      <div
        v-if="isLoading && accounts.length === 0 && journalEntries.length === 0"
        class="flex justify-center items-center min-h-62.5"
      >
        <LoadingSpinner label="Loading financial records..." />
      </div>

      <div v-else>
        <AccountsTab
          v-if="section === 'accounts'"
          :accounts="accounts"
          :is-loading="isLoading"
          @open-create-account="showCreateAccountModal = true"
        />

        <JournalEntriesTab
          v-if="section === 'entries'"
          :journal-entries="journalEntries"
          :is-loading="isLoading"
          @open-create-entry="showCreateEntryModal = true"
          @post-entry="handlePostEntry"
          @reverse-entry="handleOpenReverse"
        />

        <TrialBalanceTab
          v-if="section === 'trial_balance'"
          :trial-balance="trialBalance"
          :is-loading="isLoading"
        />
      </div>
    </main>

    <CreateAccountModal
      :open="showCreateAccountModal"
      :is-loading="isLoading"
      @close="showCreateAccountModal = false"
      @create="handleCreateAccount"
    />

    <CreateJournalEntryModal
      :open="showCreateEntryModal"
      :accounts="accounts"
      :is-loading="isLoading"
      @close="showCreateEntryModal = false"
      @create="handleCreateEntry"
    />

    <ReverseJournalEntryModal
      :open="showReverseModal"
      :entry="entryToReverse"
      :is-loading="isLoading"
      @close="showReverseModal = false"
      @confirm="handleConfirmReverse"
    />
  </div>
</template>
