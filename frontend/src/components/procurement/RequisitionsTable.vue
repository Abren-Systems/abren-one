<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Search } from "lucide-vue-next";
import type {
  PurchaseRequisition,
  RequisitionFulfillment,
} from "@/types/procurement";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";

const props = defineProps<{
  requisitions: PurchaseRequisition[];
  selectedRequisition: PurchaseRequisition | null;
  selectedFulfillment: RequisitionFulfillment | null;
}>();

const emit = defineEmits<{
  (e: "create-requisition"): void;
  (e: "view-requisition", id: string): void;
  (e: "submit-requisition", id: string): void;
  (e: "approve-requisition", id: string): void;
  (e: "reject-requisition", id: string): void;
  (e: "close-detail"): void;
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

const authStatusClasses: Record<string, string> = {
  draft: "bg-warning-50 text-warning-800 border-warning-200",
  submitted: "bg-secondary-50 text-secondary-800 border-secondary-200",
  approved: "bg-success-50 text-success-800 border-success-200",
  rejected: "bg-error-50 text-error-800 border-error-200",
};

const { can } = usePermissions();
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
              class="cursor-pointer"
              @click="handleRowClick($event, () => emit('view-requisition', r.id))"
            >
              <td class="code-cell">{{ r.requisition_number }}</td>
              <td><strong>{{ r.title }}</strong></td>
              <td>
                <StatusBadge :status="r.authorization_status" />
              </td>
              <td class="num-col font-mono">{{ r.currency }} {{ Number(r.total_estimated_cost).toFixed(2) }}</td>
              <td class="tabular-nums">{{ new Date(r.created_at).toLocaleDateString() }}</td>
              <td>
                <div class="flex gap-1.5 flex-wrap">
                  <button
                    type="button"
                    class="btn btn-secondary btn-xs"
                    @click="emit('view-requisition', r.id)"
                  >
                    View
                  </button>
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

    <div v-if="selectedRequisition" class="card mt-6 p-5">
      <div class="flex justify-between items-center mb-4">
        <div class="flex items-center flex-wrap gap-2">
          <h3 class="m-0 text-base font-semibold text-highlighted">
            {{ selectedRequisition.requisition_number }}:
            {{ selectedRequisition.title }}
          </h3>
          <span
            class="inline-flex px-2 py-0.5 rounded-full border text-xs font-semibold"
            :class="authStatusClasses[selectedRequisition.authorization_status] || 'bg-elevated text-toned border-default'"
          >
            {{ selectedRequisition.authorization_status.toUpperCase() }}
          </span>
          <span
            v-if="selectedFulfillment"
            class="inline-flex px-2 py-0.5 rounded-full border border-default text-muted text-xs font-semibold"
          >
            Fulfillment: {{ selectedFulfillment.fulfillment_position }}
          </span>
        </div>
        <button
          type="button"
          class="bg-transparent border-0 cursor-pointer text-base text-muted hover:text-highlighted"
          @click="emit('close-detail')"
        >
          ✕
        </button>
      </div>
      <div class="overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Requested</th>
              <th>Est. Unit Price</th>
              <th>Line Total</th>
              <th>Ordered</th>
              <th>Outstanding</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in selectedRequisition.items || []"
              :key="item.id"
            >
              <td>{{ item.description }}</td>
              <td>{{ item.quantity }} {{ item.unit }}</td>
              <td class="font-mono">
                {{ selectedRequisition.currency }}
                {{ Number(item.estimated_unit_price).toFixed(2) }}
              </td>
              <td class="font-mono">
                {{ selectedRequisition.currency }}
                {{ Number(item.line_total).toFixed(2) }}
              </td>
              <td>{{ item.allocated_quantity || 0 }} {{ item.unit }}</td>
              <td>
                <strong>
                  {{ item.outstanding_quantity ?? item.quantity }}
                  {{ item.unit }}
                </strong>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
