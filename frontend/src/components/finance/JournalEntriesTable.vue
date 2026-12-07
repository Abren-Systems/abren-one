<script setup lang="ts">
import { computed, ref } from "vue";
import { Search } from "lucide-vue-next";
import type { JournalEntry } from "@/types/finance";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import { usePermissions } from "@/composables/usePermissions";

const props = defineProps<{
  journalEntries: JournalEntry[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openCreateEntry"): void;
  (e: "postEntry", entryId: string): void;
  (e: "reverseEntry", entry: JournalEntry): void;
}>();

const searchQuery = ref("");
const selectedStatus = ref<string>("all");

const filteredEntries = computed(() => {
  return props.journalEntries.filter((entry) => {
    const q = searchQuery.value.toLowerCase();
    const matchesSearch =
      entry.entry_number.toLowerCase().includes(q) ||
      entry.memo.toLowerCase().includes(q);
    const matchesStatus =
      selectedStatus.value === "all" || entry.status === selectedStatus.value;
    return matchesSearch && matchesStatus;
  });
});

const { can } = usePermissions();
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-120">
        <div class="search-input-wrap">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search by entry # or memo..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedStatus" class="filter-select">
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="posted">Posted</option>
          <option value="reversed">Reversed</option>
        </select>
      </div>

      <button
        v-if="can('finance:create_journal_entry')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateEntry')"
      >
        + Record Journal Entry
      </button>
    </div>

    <div v-if="filteredEntries.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Journal Entries"
        :message="
          journalEntries.length === 0
            ? 'No double-entry journal entries recorded yet. Record your first balanced entry or wait for operational transactions to post.'
            : 'No journal entries match your search and filter criteria.'
        "
      />
    </div>

    <div v-else class="card table-card" tabindex="0" role="region" aria-label="Journal entries table">
      <table class="data-table">
        <thead>
          <tr>
            <th>Entry #</th>
            <th>Date</th>
            <th>Memo / Description</th>
            <th class="num-col">Total Amount</th>
            <th>Status</th>
            <th class="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="entry in filteredEntries" :key="entry.id">
            <td class="code-cell text-primary">{{ entry.entry_number }}</td>
            <td class="whitespace-nowrap text-muted text-[0.8rem]">{{ entry.entry_date }}</td>
            <td class="max-w-100">
              <span class="block truncate">{{ entry.memo }}</span>
              <span
                v-if="entry.reversal_of_id"
                class="inline-block mt-0.5 px-1.5 py-0.5 rounded-xs text-[0.65rem] font-bold bg-error-50 text-error-700 border border-error-200"
              >
                Reversal
              </span>
            </td>
            <td class="num-col font-mono font-bold">
              {{ entry.total_amount }} {{ entry.currency }}
            </td>
            <td>
              <StatusBadge :status="entry.status" />
            </td>
            <td class="text-right whitespace-nowrap">
              <button
                v-if="entry.status === 'draft' && can('finance:create_journal_entry')"
                type="button"
                class="btn-post px-2.5 py-1 text-xs font-semibold rounded-xs bg-primary text-inverted hover:bg-primary-700 cursor-pointer border-0 transition-colors"
                :disabled="isLoading"
                @click="emit('postEntry', entry.id)"
              >
                Post
              </button>
              <button
                v-if="entry.status === 'posted' && can('finance:reverse_entry')"
                type="button"
                class="btn-reverse px-2.5 py-1 text-xs font-semibold rounded-xs bg-error-50 text-error-800 border border-error-200 hover:bg-error-100 cursor-pointer transition-colors"
                :disabled="isLoading"
                @click="emit('reverseEntry', entry)"
              >
                Reverse
              </button>
              <span
                v-if="entry.status === 'reversed' || (!can('finance:create_journal_entry') && !can('finance:reverse_entry'))"
                class="text-dimmed text-[0.8rem]"
              >
                —
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
