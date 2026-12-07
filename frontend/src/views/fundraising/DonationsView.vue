<script setup lang="ts">
import { ref } from "vue";
import { useFundraising } from "@/composables/useFundraising";
import type { RecordDonationPayload } from "@/types/fundraising";
import PageShell from "@/components/common/PageShell.vue";
import DonationsTable from "@/components/fundraising/DonationsTable.vue";
import RecordDonationModal from "@/components/fundraising/modals/RecordDonationModal.vue";

const {
  donors,
  grants,
  donations,
  isLoading,
  errorMessage,
  successMessage,
  recordDonation,
  clearMessages,
} = useFundraising("donations");

const showRecordModal = ref(false);

async function handleRecord(payload: RecordDonationPayload) {
  try {
    await recordDonation(payload);
    showRecordModal.value = false;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Donations"
    subtitle="Recorded incoming contributions and payment channels."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="donations.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <DonationsTable
      :donations="donations"
      :is-loading="isLoading"
      @open-record-donation="showRecordModal = true"
    />

    <RecordDonationModal
      :open="showRecordModal"
      :donors="donors"
      :grants="grants"
      :is-loading="isLoading"
      @close="showRecordModal = false"
      @create="handleRecord"
    />
  </PageShell>
</template>
