<script setup lang="ts">
import { ref } from "vue";
import { useBeneficiaries } from "@/composables/useBeneficiaries";
import type { RecordDeliveryPayload } from "@/types/beneficiary";
import PageShell from "@/components/common/PageShell.vue";
import DeliveriesTable from "@/components/beneficiaries/DeliveriesTable.vue";
import RecordDeliveryModal from "@/components/beneficiaries/modals/RecordDeliveryModal.vue";

const {
  beneficiaries,
  deliveries,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  recordDelivery,
  clearMessages,
} = useBeneficiaries("deliveries");

const showRecordModal = ref(false);

function openRecordModal() {
  clearMessages();
  showRecordModal.value = true;
}

async function handleRecord(payload: RecordDeliveryPayload) {
  try {
    await recordDelivery(payload);
    showRecordModal.value = false;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Deliveries"
    subtitle="Aid distributions and direct service delivery events."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="deliveries.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <DeliveriesTable
      :deliveries="deliveries"
      :is-loading="isLoading"
      @open-record-delivery="openRecordModal"
    />

    <RecordDeliveryModal
      :open="showRecordModal"
      :beneficiaries="beneficiaries"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showRecordModal = false"
      @create="handleRecord"
    />
  </PageShell>
</template>
