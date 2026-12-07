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
  successMessage,
  recordDelivery,
  clearMessages,
} = useBeneficiaries("deliveries");

const showRecordModal = ref(false);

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
      @open-record-delivery="showRecordModal = true"
    />

    <RecordDeliveryModal
      :open="showRecordModal"
      :beneficiaries="beneficiaries"
      :is-loading="isLoading"
      @close="showRecordModal = false"
      @create="handleRecord"
    />
  </PageShell>
</template>
