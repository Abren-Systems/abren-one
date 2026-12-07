<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ArrowUpRight, Search } from "lucide-vue-next";
import type { PurchaseRequisition } from "@/types/procurement";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";

const props = defineProps<{
  requisitions: PurchaseRequisition[];
}>();

const emit = defineEmits<{
  (e: "create-requisition"): void;
  (e: "submit-requisition", id: string): void;
  (e: "approve-requisition", id: string): void;
  (e: "reject-requisition", id: string): void;
  (e: "return-requisition", id: string): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedStatus = useUrlQueryParam("status", "all");
const page = ref(1);
const pageSize = ref(25);

const filteredRequisitions = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return props.requisitions.filter((r) => {
    const matchesSearch =
      !q ||
      r.requisition_number.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q);
    const matchesStatus =
      selectedStatus.value === "all" || r.authorization_status === selectedStatus.value;
    return matchesSearch && matchesStatus;
  });
});

watch([searchQuery, selectedStatus], () => {
  page.value = 1;
});

const pagedRequisitions = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredRequisitions.value.slice(start, start + pageSize.value);
});

const { can } = usePermissions();
const router = useRouter();

function openRequisitionDetail(id: string) {
  router?.push(`/procurement/requisitions/${id}`);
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
            placeholder="Search by requisition # or title..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedStatus" class="filter-select flex-1" aria-label="Filter by status">
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="submitted">Submitted</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>
      <button
        v-if="can('procurement:create_requisition')"
        type="button"
        class="btn btn-primary btn-sm"
        @click="emit('create-requisition')"
      >
        + New Requisition
      </button>
    </div>

    <div v-if="filteredRequisitions.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Requisitions Found"
        :message="
          requisitions.length === 0
            ? 'No purchase requisitions created yet. Create a requisition to request supplies or services.'
            : 'No requisitions match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Purchase requisitions table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Number</th>
              <th>Title</th>
              <th>Authorization</th>
              <th class="num-col">Est. Cost</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in pagedRequisitions"
              :key="r.id"
              class="group/row cursor-pointer"
              @click="handleRowClick($event, () => openRequisitionDetail(r.id))"
            >
              <td class="code-cell">
                <a
                  :href="`/procurement/requisitions/${r.id}`"
                  class="inline-flex items-center gap-1 font-bold text-highlighted hover:text-primary no-underline transition-colors"
                  @click.prevent="openRequisitionDetail(r.id)"
                >
                  <span>{{ r.requisition_number }}</span>
                  <ArrowUpRight
                    :size="12"
                    class="opacity-40 group-hover/row:opacity-100 group-hover/row:text-primary transition-all"
                    aria-hidden="true"
                  />
                </a>
              </td>
              <td><strong>{{ r.title }}</strong></td>
              <td>
                <StatusBadge :status="r.authorization_status" />
              </td>
              <td class="num-col font-mono">{{ r.currency }} {{ Number(r.total_estimated_cost).toFixed(2) }}</td>
              <td class="tabular-nums">{{ new Date(r.created_at).toLocaleDateString() }}</td>
              <td>
                <div class="flex gap-1.5 flex-wrap">
                  <button
                    v-if="r.authorization_status === 'draft' && can('procurement:submit_requisition')"
                    type="button"
                    class="btn btn-secondary btn-xs"
                    @click="emit('submit-requisition', r.id)"
                  >
                    Submit
                  </button>
                  <button
                    v-if="r.authorization_status === 'submitted' && can('procurement:approve_requisition')"
                    type="button"
                    class="btn btn-soft-success btn-xs"
                    @click="emit('approve-requisition', r.id)"
                  >
                    Approve
                  </button>
                  <button
                    v-if="r.authorization_status === 'submitted' && can('procurement:approve_requisition')"
                    type="button"
                    class="btn btn-soft-danger btn-xs"
                    @click="emit('reject-requisition', r.id)"
                  >
                    Reject
                  </button>
                  <button
                    v-if="
                      (r.authorization_status === 'rejected' && can('procurement:create_requisition')) ||
                      (r.authorization_status === 'submitted' && can('procurement:approve_requisition'))
                    "
                    type="button"
                    class="btn btn-secondary btn-xs"
                    @click="emit('return-requisition', r.id)"
                  >
                    Return
                  </button>
                  <span
                    v-if="
                      !(r.authorization_status === 'draft' && can('procurement:submit_requisition')) &&
                      !(r.authorization_status === 'submitted' && can('procurement:approve_requisition')) &&
                      !(r.authorization_status === 'rejected' && can('procurement:create_requisition'))
                    "
                    class="text-xs text-dimmed"
                  >
                    —
                  </span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredRequisitions.length"
      />
    </div>
  </div>
</template>
