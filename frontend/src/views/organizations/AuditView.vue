<script setup lang="ts">
import { ref } from "vue";
import { useAudit } from "@/composables/useAudit";
import { useTenantStore } from "@/stores/tenant";
import type { AuditEvent } from "@/types/audit";
import PageShell from "@/components/common/PageShell.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import AuditEventsTable from "@/components/organizations/AuditEventsTable.vue";

const tenantStore = useTenantStore();
function canViewAudit(): boolean {
  const org = tenantStore.currentOrganization;
  if (!org) return false;
  if (Array.isArray(org.permissions)) {
    return org.permissions.includes("audit:view");
  }
  return org.role === "owner" || org.role === "admin";
}
const {
  events,
  eventsLoaded,
  eventsPagination,
  isLoading,
  errorMessage,
  clearMessages,
} = useAudit();

const inspectedEvent = ref<AuditEvent | null>(null);
</script>

<template>
  <PageShell
    title="Audit Log"
    subtitle="Immutable record of organizational actions and security events."
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="canViewAudit() && !eventsLoaded && events.length === 0"
    @dismiss-error="clearMessages"
  >
    <div v-if="!canViewAudit()" class="empty-container py-6">
      <EmptyState
        title="Restricted Access"
        message="Only organization owners and administrators can inspect the audit trail."
      />
    </div>

    <AuditEventsTable
      v-else
      :events="events"
      :page="eventsPagination.page"
      :page-size="eventsPagination.pageSize"
      :total-items="eventsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="eventsPagination.setPage"
      @update:page-size="eventsPagination.setPageSize"
      @filters-change="eventsPagination.setFilters"
      @initial-filters="eventsPagination.initFilters"
      @inspect-event="inspectedEvent = $event"
    />

    <ModalDialog
      :show="!!inspectedEvent"
      title="Audit Event Details"
      max-width="580px"
      @close="inspectedEvent = null"
    >
      <div v-if="inspectedEvent" class="flex flex-col gap-3 text-sm">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <div class="text-xs text-muted font-medium">Action</div>
            <div class="font-mono text-primary font-semibold">{{ inspectedEvent.action }}</div>
          </div>
          <div>
            <div class="text-xs text-muted font-medium">Outcome</div>
            <div class="mt-0.5"><StatusBadge :status="inspectedEvent.outcome" /></div>
          </div>
          <div>
            <div class="text-xs text-muted font-medium">Actor</div>
            <div>
              {{ inspectedEvent.actor_username || inspectedEvent.actor_type }}
              <span v-if="inspectedEvent.actor_role" class="text-xs text-muted capitalize">
                ({{ inspectedEvent.actor_role }})
              </span>
            </div>
          </div>
          <div>
            <div class="text-xs text-muted font-medium">Timestamp</div>
            <div class="tabular-nums">{{ new Date(inspectedEvent.timestamp).toLocaleString() }}</div>
          </div>
          <div>
            <div class="text-xs text-muted font-medium">Target Type</div>
            <div class="font-mono text-xs">{{ inspectedEvent.target_type }}</div>
          </div>
          <div>
            <div class="text-xs text-muted font-medium">Target ID</div>
            <div class="font-mono text-xs break-all">{{ inspectedEvent.target_id }}</div>
          </div>
          <div class="col-span-2">
            <div class="text-xs text-muted font-medium">Correlation ID</div>
            <div class="font-mono text-xs break-all">{{ inspectedEvent.correlation_id }}</div>
          </div>
        </div>

        <div>
          <div class="text-xs text-muted font-medium mb-1">Metadata</div>
          <pre class="p-3 rounded-md bg-muted border border-default text-xs font-mono overflow-x-auto m-0">{{ JSON.stringify(inspectedEvent.metadata, null, 2) }}</pre>
        </div>
      </div>

      <template #footer>
        <button type="button" class="btn btn-secondary" @click="inspectedEvent = null">
          Close
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
