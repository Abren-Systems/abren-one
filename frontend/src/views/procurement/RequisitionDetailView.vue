<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowUpRight } from "@lucide/vue";
import { parseApiError } from "@/api/client";
import { procurementApi } from "@/api/modules/procurement";
import { usePermissions } from "@/composables/usePermissions";
import { handleRowClick } from "@/composables/useRowNavigation";
import { useToastStore } from "@/stores/toast";
import { useLookupsStore } from "@/stores/lookups";
import type {
  PurchaseOrder,
  PurchaseRequisition,
  RequisitionFulfillment,
  UpdateDraftRequisitionPayload,
} from "@/types/procurement";
import PageShell from "@/components/common/PageShell.vue";
import DetailTabs, { type DetailTabItem } from "@/components/common/DetailTabs.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import CreateRequisitionModal from "@/components/procurement/modals/CreateRequisitionModal.vue";

const route = useRoute();
const router = useRouter();
const toastStore = useToastStore();
const lookupsStore = useLookupsStore();
const { can } = usePermissions();

const requisitionId = computed(() => String(route.params.id || ""));
const requisition = ref<PurchaseRequisition | null>(null);
const fulfillment = ref<RequisitionFulfillment | null>(null);
const linkedOrders = ref<PurchaseOrder[]>([]);
const activeTab = ref("items");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});

const showRejectModal = ref(false);
const showEditModal = ref(false);
const rejectReason = ref("");

function clearModalErrors() {
  errorMessage.value = null;
  fieldErrors.value = {};
}

function openEditModal() {
  clearModalErrors();
  showEditModal.value = true;
}

function openRejectModal() {
  clearModalErrors();
  rejectReason.value = "";
  showRejectModal.value = true;
}

const canReturnToDraft = computed(() => {
  const status = requisition.value?.authorization_status;
  return (
    (status === "rejected" && can("procurement:create_requisition")) ||
    (status === "submitted" && can("procurement:approve_requisition"))
  );
});

const tabs = computed<DetailTabItem[]>(() => [
  { id: "items", label: "Overview & Items", count: requisition.value?.items?.length || 0 },
  { id: "fulfillment", label: "Fulfillment", count: fulfillment.value?.items?.length || 0 },
  { id: "orders", label: "Linked Orders", count: linkedOrders.value.length },
]);

async function loadRequisitionDetail() {
  if (!requisitionId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const [reqRes, fulfillmentRes, ordersPage] = await Promise.all([
      procurementApi.getRequisition(requisitionId.value),
      procurementApi.getRequisitionFulfillment(requisitionId.value).catch(() => null),
      procurementApi.getOrders({ requisition_id: requisitionId.value, limit: 500 }).catch(() => null),
    ]);
    requisition.value = reqRes;
    fulfillment.value = fulfillmentRes;
    linkedOrders.value = Array.isArray(ordersPage?.results) ? ordersPage.results : [];
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load requisition details.").message;
  } finally {
    isLoading.value = false;
  }
}

async function handleSubmit() {
  if (!requisition.value) return;
  isLoading.value = true;
  clearModalErrors();
  try {
    await procurementApi.submitRequisition(requisition.value.id);
    lookupsStore.invalidate("requisitions");
    toastStore.success("Requisition submitted for approval.");
    await loadRequisitionDetail();
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to submit requisition.").message;
  } finally {
    isLoading.value = false;
  }
}

async function handleApprove() {
  if (!requisition.value) return;
  isLoading.value = true;
  clearModalErrors();
  try {
    await procurementApi.approveRequisition(requisition.value.id);
    lookupsStore.invalidate("requisitions");
    toastStore.success("Requisition approved.");
    await loadRequisitionDetail();
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to approve requisition.").message;
  } finally {
    isLoading.value = false;
  }
}

async function confirmReject() {
  if (!requisition.value || !rejectReason.value.trim()) return;
  isLoading.value = true;
  clearModalErrors();
  try {
    await procurementApi.rejectRequisition(requisition.value.id, rejectReason.value.trim());
    lookupsStore.invalidate("requisitions");
    toastStore.success("Requisition rejected.");
    showRejectModal.value = false;
    rejectReason.value = "";
    await loadRequisitionDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to reject requisition.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

async function handleReturnToDraft() {
  if (!requisition.value) return;
  isLoading.value = true;
  clearModalErrors();
  try {
    await procurementApi.returnRequisition(requisition.value.id);
    lookupsStore.invalidate("requisitions");
    toastStore.success("Requisition returned to draft.");
    await loadRequisitionDetail();
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to return requisition.").message;
  } finally {
    isLoading.value = false;
  }
}

function openOrder(id: string) {
  router?.push(`/procurement/orders/${id}`);
}

async function handleSaveDraft(payload: UpdateDraftRequisitionPayload) {
  if (!requisition.value) return;
  isLoading.value = true;
  clearModalErrors();
  try {
    await procurementApi.updateRequisition(requisition.value.id, payload);
    lookupsStore.invalidate("requisitions");
    toastStore.success("Draft requisition updated.");
    showEditModal.value = false;
    await loadRequisitionDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to update requisition.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

watch(requisitionId, loadRequisitionDetail);
onMounted(loadRequisitionDetail);
</script>

<template>
  <PageShell
    :title="requisition ? requisition.requisition_number : 'Requisition'"
    :subtitle="requisition ? requisition.title : 'Requisition details'"
    :back-to="{ label: 'Back to Requisitions', to: '/procurement' }"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!requisition"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <div v-if="requisition" class="flex items-center gap-2 flex-wrap">
        <StatusBadge :status="requisition.authorization_status" />
        <StatusBadge v-if="fulfillment" :status="fulfillment.fulfillment_position" />
      </div>
    </template>

    <template #actions>
      <button
        v-if="requisition?.authorization_status === 'draft' && can('procurement:create_requisition')"
        type="button"
        class="btn btn-secondary btn-sm"
        :disabled="isLoading"
        @click="openEditModal"
      >
        Edit Draft
      </button>
      <button
        v-if="requisition?.authorization_status === 'draft' && can('procurement:submit_requisition')"
        type="button"
        class="btn btn-primary btn-sm"
        :disabled="isLoading"
        @click="handleSubmit"
      >
        Submit for Approval
      </button>
      <button
        v-if="requisition?.authorization_status === 'submitted' && can('procurement:approve_requisition')"
        type="button"
        class="btn btn-primary btn-sm"
        :disabled="isLoading"
        @click="handleApprove"
      >
        Approve
      </button>
      <button
        v-if="canReturnToDraft"
        type="button"
        class="btn btn-secondary btn-sm"
        :disabled="isLoading"
        @click="handleReturnToDraft"
      >
        Return to Draft
      </button>
      <button
        v-if="requisition?.authorization_status === 'submitted' && can('procurement:approve_requisition')"
        type="button"
        class="btn btn-danger btn-sm"
        :disabled="isLoading"
        @click="openRejectModal"
      >
        Reject
      </button>
    </template>

    <div v-if="requisition" class="flex flex-col gap-5">
      <DetailTabs v-model="activeTab" :tabs="tabs" aria-label="Requisition sections" />

      <div v-if="activeTab === 'items'" class="flex flex-col gap-5">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="card p-4">
            <span class="text-xs font-semibold uppercase tracking-wider text-muted block">
              Estimated Total
            </span>
            <strong class="text-lg font-mono text-highlighted mt-1 block tabular-nums">
              {{ requisition.currency }} {{ Number(requisition.total_estimated_cost).toFixed(2) }}
            </strong>
          </div>
          <div class="card p-4">
            <span class="text-xs font-semibold uppercase tracking-wider text-muted block">
              Created Date
            </span>
            <strong class="text-sm text-highlighted mt-1 block tabular-nums">
              {{ new Date(requisition.created_at).toLocaleDateString() }}
            </strong>
          </div>
          <div class="card p-4">
            <span class="text-xs font-semibold uppercase tracking-wider text-muted block">
              Notes
            </span>
            <p class="text-sm text-highlighted mt-1 mb-0">
              {{ requisition.notes || "No notes provided." }}
            </p>
          </div>
        </div>

        <div
          v-if="requisition.rejection_reason"
          class="bg-error-50 border border-error-200 text-error-800 rounded-md px-4 py-3 text-sm"
          role="note"
        >
          <strong>Rejection Reason:</strong> {{ requisition.rejection_reason }}
        </div>

        <EmptyState
          v-if="!requisition.items?.length"
          title="No Line Items"
          message="This requisition has no line items."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Requisition line items">
          <table class="data-table">
            <thead>
              <tr>
                <th>Description</th>
                <th class="num-col">Requested</th>
                <th class="num-col">Est. Unit Price</th>
                <th class="num-col">Line Total</th>
                <th class="num-col">Ordered</th>
                <th class="num-col">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in requisition.items" :key="item.id">
                <td><strong>{{ item.description }}</strong></td>
                <td class="num-col tabular-nums">{{ item.quantity }} {{ item.unit }}</td>
                <td class="num-col font-mono">
                  {{ requisition.currency }} {{ Number(item.estimated_unit_price).toFixed(2) }}
                </td>
                <td class="num-col font-mono font-semibold">
                  {{ requisition.currency }} {{ Number(item.line_total).toFixed(2) }}
                </td>
                <td class="num-col tabular-nums">{{ item.allocated_quantity || 0 }} {{ item.unit }}</td>
                <td class="num-col tabular-nums">
                  <strong>{{ item.outstanding_quantity ?? item.quantity }} {{ item.unit }}</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'fulfillment'">
        <EmptyState
          v-if="!fulfillment || !fulfillment.items.length"
          title="No Fulfillment Data"
          message="No fulfillment progress has been recorded for this requisition yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Requisition fulfillment table">
          <table class="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th class="num-col">Requested</th>
                <th class="num-col">Ordered</th>
                <th class="num-col">Accepted</th>
                <th class="num-col">To Order</th>
                <th class="num-col">Pending Delivery</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="fi in fulfillment.items" :key="fi.item_id">
                <td><strong>{{ fi.description }}</strong></td>
                <td class="num-col tabular-nums">{{ fi.quantity_requested }} {{ fi.unit }}</td>
                <td class="num-col tabular-nums">{{ fi.quantity_ordered }} {{ fi.unit }}</td>
                <td class="num-col tabular-nums text-success-700 font-semibold">
                  {{ fi.quantity_accepted }} {{ fi.unit }}
                </td>
                <td class="num-col tabular-nums">{{ fi.quantity_outstanding_order }} {{ fi.unit }}</td>
                <td class="num-col tabular-nums font-semibold">
                  {{ fi.quantity_outstanding_delivery }} {{ fi.unit }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'orders'">
        <EmptyState
          v-if="linkedOrders.length === 0"
          title="No Linked Purchase Orders"
          message="No purchase orders have been created against this requisition yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Linked purchase orders">
          <table class="data-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Vendor</th>
                <th>Status</th>
                <th class="num-col">Total Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="o in linkedOrders"
                :key="o.id"
                class="group/row cursor-pointer"
                @click="handleRowClick($event, () => openOrder(o.id))"
              >
                <td class="code-cell">
                  <a
                    :href="`/procurement/orders/${o.id}`"
                    class="inline-flex items-center gap-1 font-bold text-highlighted hover:text-primary no-underline transition-colors"
                    @click.prevent="openOrder(o.id)"
                  >
                    <span>{{ o.order_number }}</span>
                    <ArrowUpRight
                      :size="12"
                      class="opacity-40 group-hover/row:opacity-100 group-hover/row:text-primary transition-all"
                      aria-hidden="true"
                    />
                  </a>
                </td>
                <td>{{ o.vendor_name }}</td>
                <td><StatusBadge :status="o.status" /></td>
                <td class="num-col font-mono font-semibold">
                  {{ o.currency }} {{ Number(o.total_amount).toFixed(2) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <ModalDialog
      :show="showRejectModal"
      title="Reject Purchase Requisition"
      max-width="460px"
      :error-message="errorMessage"
      @close="showRejectModal = false"
    >
      <form @submit.prevent="confirmReject" class="modal-form">
        <div class="form-group">
          <label class="form-label" for="req-detail-reject-reason">Rejection Reason *</label>
          <textarea
            id="req-detail-reject-reason"
            v-model="rejectReason"
            class="form-textarea"
            :class="{ 'border-error!': fieldErrors?.reason || fieldErrors?.rejection_reason }"
            rows="3"
            required
            placeholder="Explain why this requisition is being rejected..."
            :disabled="isLoading"
          />
          <FormFieldError :error="fieldErrors?.reason || fieldErrors?.rejection_reason" />
        </div>
        <div class="modal-actions">
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isLoading"
            @click="showRejectModal = false"
          >
            Back
          </button>
          <button
            type="submit"
            class="btn btn-danger"
            :disabled="isLoading || !rejectReason.trim()"
          >
            {{ isLoading ? "Rejecting..." : "Reject Requisition" }}
          </button>
        </div>
      </form>
    </ModalDialog>

    <CreateRequisitionModal
      :show="showEditModal"
      :requisition="requisition"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @submit="handleSaveDraft"
    />
  </PageShell>
</template>
