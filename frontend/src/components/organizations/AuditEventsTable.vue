<script setup lang="ts">
import { computed } from "vue";
import { Search } from "lucide-vue-next";
import type { ListAuditEventsParams } from "@/api/modules/audit";
import type { AuditEvent } from "@/types/audit";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

withDefaults(
  defineProps<{
    events: AuditEvent[];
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
  (e: "inspect-event", event: AuditEvent): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListAuditEventsParams): void;
  (e: "initialFilters", filters: ListAuditEventsParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedOutcome = useUrlQueryParam("outcome", "all");

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || selectedOutcome.value !== "all"
);

useServerFilters<ListAuditEventsParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
    outcome:
      selectedOutcome.value !== "all"
        ? (selectedOutcome.value as ListAuditEventsParams["outcome"])
        : undefined,
  }),
  immediateSources: [selectedOutcome],
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

function formatTimestamp(iso: string): string {
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? iso : dt.toLocaleString();
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-130">
        <div class="search-input-wrap flex-2">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search by action, actor, or target..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedOutcome" class="filter-select flex-1" aria-label="Filter by outcome">
          <option value="all">All Outcomes</option>
          <option value="success">Success</option>
          <option value="denied">Denied</option>
          <option value="failed">Failed</option>
        </select>
      </div>
    </div>

    <div v-if="events.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Audit Events Found"
        :message="
          !hasActiveFilters
            ? 'No audit trail entries have been recorded for this organization yet.'
            : 'No audit events match your current search or outcome filter.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Audit log table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Actor</th>
              <th>Role</th>
              <th>Action</th>
              <th>Target</th>
              <th>Outcome</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="ev in events"
              :key="ev.id"
              class="cursor-pointer"
              @click="handleRowClick($event, () => emit('inspect-event', ev))"
            >
              <td class="tabular-nums text-xs text-muted whitespace-nowrap">
                {{ formatTimestamp(ev.timestamp) }}
              </td>
              <td>
                <strong>{{ ev.actor_username || ev.actor_type }}</strong>
              </td>
              <td class="capitalize text-muted">{{ ev.actor_role || "—" }}</td>
              <td class="code-cell text-primary">{{ ev.action }}</td>
              <td>
                <span class="text-xs text-toned">{{ ev.target_type }}</span>
              </td>
              <td>
                <StatusBadge :status="ev.outcome" />
              </td>
              <td>
                <button
                  type="button"
                  class="btn btn-secondary btn-xs"
                  @click="emit('inspect-event', ev)"
                >
                  Inspect
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? events.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
