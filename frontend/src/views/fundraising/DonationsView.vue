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
  donationsLoaded,
  donationsPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  recordDonation,
  clearMessages,
} = useFundraising("donations");

const showRecordModal = ref(false);

function openRecordModal() {
  clearMessages();
  showRecordModal.value = true;
}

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
    :is-empty="!donationsLoaded && donations.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <DonationsTable
      :donations="donations"
      :page="donationsPagination.page"
      :page-size="donationsPagination.pageSize"
      :total-items="donationsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="donationsPagination.setPage"
      @update:page-size="donationsPagination.setPageSize"
      @filters-change="donationsPagination.setFilters"
      @initial-filters="donationsPagination.initFilters"
      @open-record-donation="openRecordModal"
    />

    <RecordDonationModal
      :open="showRecordModal"
      :donors="donors"
      :grants="grants"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showRecordModal = false"
      @create="handleRecord"
    />
  </PageShell>
</template>
