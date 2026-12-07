<script setup lang="ts">
import { computed, ref } from "vue";
import { useFundraising } from "@/composables/useFundraising";
import type {
  CreateDonorPayload,
  CreateGrantPayload,
  RecordDonationPayload,
} from "@/types/fundraising";

import DonorsTab from "@/components/fundraising/tabs/DonorsTab.vue";
import GrantsTab from "@/components/fundraising/tabs/GrantsTab.vue";
import DonationsTab from "@/components/fundraising/tabs/DonationsTab.vue";

import CreateDonorModal from "@/components/fundraising/modals/CreateDonorModal.vue";
import CreateGrantModal from "@/components/fundraising/modals/CreateGrantModal.vue";
import RecordDonationModal from "@/components/fundraising/modals/RecordDonationModal.vue";
import AlertBanner from "@/components/common/AlertBanner.vue";
import SkeletonLoader from "@/components/common/SkeletonLoader.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";

type Section = "donors" | "grants" | "donations";

const props = withDefaults(
  defineProps<{
    section?: Section;
  }>(),
  {
    section: "donors",
  }
);

const sectionMeta: Record<Section, { title: string; subtitle: string }> = {
  donors: {
    title: "Donors",
    subtitle: "Supporters, institutional partners, and contact records.",
  },
  grants: {
    title: "Grants",
    subtitle: "Funding agreements, commitments, and grant lifecycles.",
  },
  donations: {
    title: "Donations",
    subtitle: "Recorded incoming contributions and payment channels.",
  },
};

const currentMeta = computed(() => sectionMeta[props.section]);

const {
  donors,
  grants,
  donations,
  isLoading,
  errorMessage,
  successMessage,
  createDonor,
  createGrant,
  awardGrant,
  activateGrant,
  closeGrant,
  recordDonation,
  clearMessages,
} = useFundraising();

const showCreateDonorModal = ref(false);
const showCreateGrantModal = ref(false);
const showRecordDonationModal = ref(false);
const grantIdPendingClose = ref<string | null>(null);

async function handleCreateDonor(payload: CreateDonorPayload) {
  try {
    await createDonor(payload);
    showCreateDonorModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleCreateGrant(payload: CreateGrantPayload) {
  try {
    await createGrant(payload);
    showCreateGrantModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleRecordDonation(payload: RecordDonationPayload) {
  try {
    await recordDonation(payload);
    showRecordDonationModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleAwardGrant(grantId: string) {
  try {
    await awardGrant(grantId);
  } catch {
    // Handled in composable
  }
}

async function handleActivateGrant(grantId: string) {
  try {
    await activateGrant(grantId);
  } catch {
    // Handled in composable
  }
}

function handleCloseGrant(grantId: string) {
  grantIdPendingClose.value = grantId;
}

async function confirmCloseGrant() {
  if (!grantIdPendingClose.value) return;
  try {
    await closeGrant(grantIdPendingClose.value);
    grantIdPendingClose.value = null;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h1 class="page-title">{{ currentMeta.title }}</h1>
        <p class="page-subtitle">{{ currentMeta.subtitle }}</p>
      </div>
    </div>

    <AlertBanner
      v-if="errorMessage"
      type="error"
      :message="errorMessage"
      @dismiss="clearMessages"
    />
    <AlertBanner
      v-if="successMessage"
      type="success"
      :message="successMessage"
      @dismiss="clearMessages"
    />

    <div
      v-if="isLoading && donors.length === 0 && grants.length === 0 && donations.length === 0"
      class="card"
    >
      <SkeletonLoader :rows="4" :header="true" header-width="220px" />
    </div>

    <div v-else class="flex flex-col">
      <DonorsTab
        v-if="section === 'donors'"
        :donors="donors"
        :is-loading="isLoading"
        @open-create-donor="showCreateDonorModal = true"
      />

      <GrantsTab
        v-else-if="section === 'grants'"
        :grants="grants"
        :is-loading="isLoading"
        @open-create-grant="showCreateGrantModal = true"
        @award-grant="handleAwardGrant"
        @activate-grant="handleActivateGrant"
        @close-grant="handleCloseGrant"
      />

      <DonationsTab
        v-else-if="section === 'donations'"
        :donations="donations"
        :is-loading="isLoading"
        @open-record-donation="showRecordDonationModal = true"
      />
    </div>

    <CreateDonorModal
      :open="showCreateDonorModal"
      :is-loading="isLoading"
      @close="showCreateDonorModal = false"
      @create="handleCreateDonor"
    />

    <CreateGrantModal
      :open="showCreateGrantModal"
      :donors="donors"
      :is-loading="isLoading"
      @close="showCreateGrantModal = false"
      @create="handleCreateGrant"
    />

    <RecordDonationModal
      :open="showRecordDonationModal"
      :donors="donors"
      :grants="grants"
      :is-loading="isLoading"
      @close="showRecordDonationModal = false"
      @create="handleRecordDonation"
    />

    <ModalDialog
      :show="!!grantIdPendingClose"
      title="Close Grant"
      max-width="440px"
      @close="grantIdPendingClose = null"
    >
      <p class="text-sm text-toned leading-relaxed">
        Are you sure you want to close this grant? Closed grants stop accepting new disbursements.
      </p>
      <template #footer>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isLoading"
          @click="grantIdPendingClose = null"
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn btn-danger"
          :disabled="isLoading"
          @click="confirmCloseGrant"
        >
          {{ isLoading ? "Closing..." : "Close Grant" }}
        </button>
      </template>
    </ModalDialog>
  </div>
</template>
