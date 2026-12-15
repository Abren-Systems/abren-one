<script setup lang="ts">
import { computed, inject } from "vue";
import { routerKey } from "vue-router";
import { ArrowUpRight, Search } from "@lucide/vue";
import type { ListJournalEntriesParams } from "@/api/modules/finance";
import type { JournalEntry } from "@/types/finance";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

withDefaults(
  defineProps<{
    journalEntries: JournalEntry[];
    page?: number;
    pageSize?: number;
    totalItems?: number;
    isLoading?: boolean;
  }>(),
  {
    page: 1,
    pageSize: 25,
    totalItems: undefined,
    isLoading: false,
  }
);

const emit = defineEmits<{
  (e: "openCreateEntry"): void;
  (e: "postEntry", entryId: string): void;
  (e: "reverseEntry", entry: JournalEntry): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListJournalEntriesParams): void;
  (e: "initialFilters", filters: ListJournalEntriesParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedStatus = useUrlQueryParam("status", "all");

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || selectedStatus.value !== "all"
);

useServerFilters<ListJournalEntriesParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
    status: selectedStatus.value !== "all" ? selectedStatus.value : undefined,
  }),
  immediateSources: [selectedStatus],
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

const { can } = usePermissions();
const router = inject(routerKey, null);

function openEntry(entryId: string) {
  router?.push(`/finance/journal/${entryId}`);
}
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
        + Record Entry
      </button>
    </div>

    <div v-if="journalEntries.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Journal Entries"
        :message="
          !hasActiveFilters
            ? 'No double-entry journal entries recorded yet. Record your first balanced entry or wait for operational transactions to post.'
            : 'No journal entries match your search and filter criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Journal entries table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Entry #</th>
              <th>Date</th>
              <th>Period</th>
              <th>Memo / Description</th>
              <th class="num-col">Total Amount</th>
              <th>Status</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="entry in journalEntries"
              :key="entry.id"
              class="group/row cursor-pointer"
              @click="handleRowClick($event, () => openEntry(entry.id))"
            >
            <td class="code-cell text-primary">
              <a
                :href="`/finance/journal/${entry.id}`"
                class="inline-flex items-center gap-1 font-semibold text-primary hover:underline no-underline"
                @click.prevent="openEntry(entry.id)"
              >
                <span>{{ entry.entry_number }}</span>
                <ArrowUpRight
                  :size="12"
                  class="opacity-40 group-hover/row:opacity-100 transition-opacity"
                  aria-hidden="true"
                />
              </a>
            </td>
            <td class="whitespace-nowrap text-muted text-[0.8rem]">{{ entry.entry_date }}</td>
            <td class="whitespace-nowrap text-muted text-[0.8rem]">
              FY {{ entry.fiscal_year }} · P{{ entry.fiscal_period }}
            </td>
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
                v-if="entry.status === 'draft' && can('finance:post_entry')"
                type="button"
                class="btn-post btn btn-primary btn-xs"
                :disabled="isLoading"
                @click.stop="emit('postEntry', entry.id)"
              >
                Post
              </button>
              <button
                v-if="entry.status === 'posted' && can('finance:reverse_entry')"
                type="button"
                class="btn-reverse btn btn-soft-danger btn-xs"
                :disabled="isLoading"
                @click.stop="emit('reverseEntry', entry)"
              >
                Reverse
              </button>
              <span
                v-if="entry.status === 'reversed' || (entry.status === 'draft' && !can('finance:post_entry')) || (entry.status === 'posted' && !can('finance:reverse_entry'))"
                class="text-dimmed text-[0.8rem]"
              >
                —
              </span>
            </td>
          </tr>
        </tbody>
      </table>
      </div>
      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? journalEntries.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
