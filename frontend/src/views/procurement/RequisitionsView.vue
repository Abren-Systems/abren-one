<script setup lang="ts">
import { ref } from "vue";
import { procurementApi } from "@/api/modules/procurement";
import { useProcurement } from "@/composables/useProcurement";
import PageShell from "@/components/common/PageShell.vue";
import RequisitionsTable from "@/components/procurement/RequisitionsTable.vue";
import CreateRequisitionModal from "@/components/procurement/modals/CreateRequisitionModal.vue";

const {
  requisitions,
  selectedRequisition,
  isLoading,
  errorMessage,
  successMessage,
  createRequisition,
  submitRequisition,
  approveRequisition,
  clearMessages,
} = useProcurement("requisitions");

const isCreating = ref(false);

async function onViewRequisition(id: string) {
  try {
    selectedRequisition.value = await procurementApi.getRequisition(id);
  } catch {
    selectedRequisition.value = requisitions.value.find((r) => r.id === id) ?? null;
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
      :selected-requisition="selectedRequisition"
      :selected-fulfillment="null"
      @create-requisition="isCreating = true"
      @view-requisition="onViewRequisition"
      @submit-requisition="submitRequisition"
      @approve-requisition="approveRequisition"
      @close-detail="selectedRequisition = null"
    />

    <CreateRequisitionModal
      :show="isCreating"
      :is-loading="isLoading"
      @close="isCreating = false"
      @submit="handleSubmit"
    />
  </PageShell>
</template>
