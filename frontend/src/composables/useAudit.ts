import { getCurrentInstance, onMounted, ref, watch } from "vue";
import { parseApiError } from "@/api/client";
import { auditApi, type ListAuditEventsParams } from "@/api/modules/audit";
import { usePermissions } from "@/composables/usePermissions";
import { usePaginatedList } from "@/composables/useServerPagination";
import { useTenantStore } from "@/stores/tenant";
import { useToastStore } from "@/stores/toast";
import { emptyPage } from "@/types/api";
import type { AuditEvent } from "@/types/audit";

export function useAudit() {
  const tenantStore = useTenantStore();
  const toastStore = useToastStore();
  const { can } = usePermissions();

  const isLoading = ref(false);
  const errorMessage = ref<string | null>(null);

  const eventList = usePaginatedList<AuditEvent, ListAuditEventsParams>(
    (params) => auditApi.getEvents(params),
    {
      enabled: () => Boolean(tenantStore.currentOrganizationId) && can("org:view_audit"),
      onStart: () => {
        isLoading.value = true;
        errorMessage.value = null;
      },
      onError: (err: unknown) => {
        const parsed = parseApiError(err, "Failed to load audit events.");
        errorMessage.value = parsed.message;
        toastStore.error(errorMessage.value);
      },
      onFinally: () => {
        isLoading.value = false;
      },
    }
  );

  async function loadData() {
    if (!tenantStore.currentOrganizationId) return;
    if (!can("org:view_audit")) {
      eventList.items.value = emptyPage<AuditEvent>().results;
      eventList.hasLoaded.value = true;
      return;
    }
    await eventList.load();
  }

  function clearMessages() {
    errorMessage.value = null;
  }

  watch(
    () => tenantStore.currentOrganizationId,
    () => {
      eventList.resetPage();
      void loadData();
    }
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      void loadData();
    });
  }

  return {
    events: eventList.items,
    eventsLoaded: eventList.hasLoaded,
    eventsPagination: eventList.pagination,
    isLoading,
    errorMessage,
    loadData,
    clearMessages,
  };
}
