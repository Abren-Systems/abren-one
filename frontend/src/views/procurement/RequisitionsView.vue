<script setup lang="ts">
import { ref } from "vue";
import { useProcurement } from "@/composables/useProcurement";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import RequisitionsTable from "@/components/procurement/RequisitionsTable.vue";
import CreateRequisitionModal from "@/components/procurement/modals/CreateRequisitionModal.vue";

const {
  requisitions,
  requisitionsLoaded,
  requisitionsPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createRequisition,
  submitRequisition,
  approveRequisition,
  rejectRequisition,
  returnRequisition,
  clearMessages,
} = useProcurement("requisitions");

const isCreating = ref(false);
const reqPendingRejectId = ref<string | null>(null);
const rejectReason = ref("");

function openCreateModal() {
  clearMessages();
  isCreating.value = true;
}

function openRejectModal(id: string) {
  clearMessages();
  reqPendingRejectId.value = id;
  rejectReason.value = "";
}

async function confirmReject() {
  if (!reqPendingRejectId.value || !rejectReason.value.trim()) return;
  try {
    await rejectRequisition(reqPendingRejectId.value, rejectReason.value.trim());
    reqPendingRejectId.value = null;
    rejectReason.value = "";
  } catch {
    // Handled by composable
  }
}

async function handleSubmit(payload: unknown) {
  try {
    await createRequisition(payload);
    isCreating.value = false;
  } catch {
    // Handled by composable
  }
}
</script>

<template>
  <PageShell
    title="Requisitions"
    subtitle="Purchase requests and authorization pipeline."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!requisitionsLoaded && requisitions.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <RequisitionsTable
      :requisitions="requisitions"
      :page="requisitionsPagination.page"
      :page-size="requisitionsPagination.pageSize"
      :total-items="requisitionsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="requisitionsPagination.setPage"
      @update:page-size="requisitionsPagination.setPageSize"
      @filters-change="requisitionsPagination.setFilters"
      @initial-filters="requisitionsPagination.initFilters"
      @create-requisition="openCreateModal"
      @submit-requisition="submitRequisition"
      @approve-requisition="approveRequisition"
      @reject-requisition="openRejectModal"
      @return-requisition="returnRequisition"
    />

    <CreateRequisitionModal
      :show="isCreating"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="isCreating = false"
      @submit="handleSubmit"
    />

    <ModalDialog
      :show="!!reqPendingRejectId"
      title="Reject Purchase Requisition"
      max-width="460px"
      :error-message="errorMessage"
      @close="reqPendingRejectId = null"
    >
      <form @submit.prevent="confirmReject" class="modal-form">
        <div class="form-group">
          <label class="form-label" for="req-reject-reason">Rejection Reason *</label>
          <textarea
            id="req-reject-reason"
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
            @click="reqPendingRejectId = null"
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
  </PageShell>
</template>
