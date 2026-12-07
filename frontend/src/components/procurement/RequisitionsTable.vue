<script setup lang="ts">
import type {
  PurchaseRequisition,
  RequisitionFulfillment,
} from "@/types/procurement";
import { usePermissions } from "@/composables/usePermissions";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";

defineProps<{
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

const authStatusClasses: Record<string, string> = {
  draft: "bg-warning-50 text-warning-800 border-warning-200",
  submitted: "bg-secondary-50 text-secondary-800 border-secondary-200",
  approved: "bg-success-50 text-success-800 border-success-200",
  rejected: "bg-error-50 text-error-800 border-error-200",
};

const { can } = usePermissions();
</script>

<template>
  <div>
    <div class="toolbar mb-4">
      <span v-if="requisitions.length > 0" class="text-xs text-muted">
        {{ requisitions.length }} {{ requisitions.length === 1 ? "requisition" : "requisitions" }}
      </span>
      <div v-else></div>
      <button
        v-if="can('procurement:create_requisition')"
        type="button"
        class="btn btn-primary btn-sm"
        @click="emit('create-requisition')"
      >
        + Raise Requisition
      </button>
    </div>

    <div v-if="requisitions.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Requisitions Found"
        message="No purchase requisitions have been raised yet. Create a requisition to request supplies or services."
      />
    </div>

    <div v-else class="card table-card" tabindex="0" role="region" aria-label="Purchase requisitions table">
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
          <tr v-for="r in requisitions" :key="r.id">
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
