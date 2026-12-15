<script setup lang="ts">
import { ref } from "vue";
import { useFinance } from "@/composables/useFinance";
import type { CreateJournalEntryPayload, JournalEntry } from "@/types/finance";
import PageShell from "@/components/common/PageShell.vue";
import JournalEntriesTable from "@/components/finance/JournalEntriesTable.vue";
import CreateJournalEntryModal from "@/components/finance/modals/CreateJournalEntryModal.vue";
import ReverseJournalEntryModal from "@/components/finance/modals/ReverseJournalEntryModal.vue";

const {
  glAccounts,
  journalEntries,
  journalEntriesLoaded,
  journalEntriesPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createJournalEntry,
  postJournalEntry,
  reverseJournalEntry,
  clearMessages,
} = useFinance("entries");

const showCreateModal = ref(false);
const showReverseModal = ref(false);
const entryToReverse = ref<JournalEntry | null>(null);

function openCreateModal() {
  clearMessages();
  showCreateModal.value = true;
}

async function handleCreate(payload: CreateJournalEntryPayload) {
  try {
    await createJournalEntry(payload);
    showCreateModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handlePost(entryId: string) {
  try {
    await postJournalEntry(entryId);
  } catch {
    // Handled in composable
  }
}

function handleOpenReverse(entry: JournalEntry) {
  clearMessages();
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
  <PageShell
    title="Journal"
    subtitle="Double-entry journal records, postings, and reversals."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!journalEntriesLoaded && journalEntries.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <JournalEntriesTable
      :journal-entries="journalEntries"
      :page="journalEntriesPagination.page"
      :page-size="journalEntriesPagination.pageSize"
      :total-items="journalEntriesPagination.totalItems"
      :is-loading="isLoading"
      @update:page="journalEntriesPagination.setPage"
      @update:page-size="journalEntriesPagination.setPageSize"
      @filters-change="journalEntriesPagination.setFilters"
      @initial-filters="journalEntriesPagination.initFilters"
      @open-create-entry="openCreateModal"
      @post-entry="handlePost"
      @reverse-entry="handleOpenReverse"
    />

    <CreateJournalEntryModal
      :open="showCreateModal"
      :accounts="glAccounts"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreateModal = false"
      @create="handleCreate"
    />

    <ReverseJournalEntryModal
      :open="showReverseModal"
      :entry="entryToReverse"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showReverseModal = false"
      @confirm="handleConfirmReverse"
    />
  </PageShell>
</template>
