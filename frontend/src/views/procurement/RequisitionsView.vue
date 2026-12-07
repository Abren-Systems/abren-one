<script setup lang="ts">
import { ref } from "vue";
import { useProcurement } from "@/composables/useProcurement";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import RequisitionsTable from "@/components/procurement/RequisitionsTable.vue";
import CreateRequisitionModal from "@/components/procurement/modals/CreateRequisitionModal.vue";

const {
  requisitions,
  isLoading,
  errorMessage,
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

function openRejectModal(id: string) {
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
    :is-empty="requisitions.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <RequisitionsTable
      :requisitions="requisitions"
      @create-requisition="isCreating = true"
      @submit-requisition="submitRequisition"
      @approve-requisition="approveRequisition"
      @reject-requisition="openRejectModal"
      @return-requisition="returnRequisition"
    />

    <CreateRequisitionModal
      :show="isCreating"
      :is-loading="isLoading"
      @close="isCreating = false"
      @submit="handleSubmit"
    />

    <ModalDialog
      :show="!!reqPendingRejectId"
      title="Reject Purchase Requisition"
      max-width="460px"
      @close="reqPendingRejectId = null"
    >
      <form @submit.prevent="confirmReject" class="modal-form">
        <div class="form-group">
          <label class="form-label" for="req-reject-reason">Rejection Reason *</label>
          <textarea
            id="req-reject-reason"
            v-model="rejectReason"
            class="form-textarea"
            rows="3"
            required
            placeholder="Explain why this requisition is being rejected..."
            :disabled="isLoading"
          />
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
