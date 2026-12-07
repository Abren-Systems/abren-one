<script setup lang="ts">
import { computed, ref } from "vue";
import { useBeneficiaries } from "@/composables/useBeneficiaries";
import type {
  RecordDeliveryPayload,
  RegisterBeneficiaryPayload,
} from "@/types/beneficiary";

import BeneficiariesTab from "@/components/beneficiaries/tabs/BeneficiariesTab.vue";
import DeliveriesTab from "@/components/beneficiaries/tabs/DeliveriesTab.vue";

import RegisterBeneficiaryModal from "@/components/beneficiaries/modals/RegisterBeneficiaryModal.vue";
import RecordDeliveryModal from "@/components/beneficiaries/modals/RecordDeliveryModal.vue";

type Section = "beneficiaries" | "deliveries";

const props = withDefaults(
  defineProps<{
    section?: Section;
  }>(),
  {
    section: "beneficiaries",
  }
);

const sectionMeta: Record<Section, { title: string; subtitle: string }> = {
  beneficiaries: {
    title: "Profiles",
    subtitle: "Recipient profiles, household records, and vulnerability levels.",
  },
  deliveries: {
    title: "Deliveries",
    subtitle: "Aid distributions and direct service delivery events.",
  },
};

const currentMeta = computed(() => sectionMeta[props.section]);

const {
  beneficiaries,
  deliveries,
  isLoading,
  errorMessage,
  successMessage,
  registerBeneficiary,
  recordDelivery,
  clearMessages,
} = useBeneficiaries();

const showRegisterModal = ref(false);
const showRecordDeliveryModal = ref(false);

async function handleRegisterBeneficiary(payload: RegisterBeneficiaryPayload) {
  try {
    await registerBeneficiary(payload);
    showRegisterModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleRecordDelivery(payload: RecordDeliveryPayload) {
  try {
    await recordDelivery(payload);
    showRecordDeliveryModal.value = false;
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

    <div v-if="errorMessage" class="alert alert-error" role="alert">
      <span>{{ errorMessage }}</span>
      <button type="button" class="alert-close" @click="clearMessages">✕</button>
    </div>

    <div v-if="successMessage" class="alert alert-success" role="status">
      <span>{{ successMessage }}</span>
      <button type="button" class="alert-close" @click="clearMessages">✕</button>
    </div>

    <div class="flex flex-col">
      <BeneficiariesTab
        v-if="section === 'beneficiaries'"
        :beneficiaries="beneficiaries"
        :is-loading="isLoading"
        @open-register="showRegisterModal = true"
      />

      <DeliveriesTab
        v-else-if="section === 'deliveries'"
        :deliveries="deliveries"
        :is-loading="isLoading"
        @open-record-delivery="showRecordDeliveryModal = true"
      />
    </div>

    <RegisterBeneficiaryModal
      :open="showRegisterModal"
      :is-loading="isLoading"
      @close="showRegisterModal = false"
      @create="handleRegisterBeneficiary"
    />

    <RecordDeliveryModal
      :open="showRecordDeliveryModal"
      :beneficiaries="beneficiaries"
      :is-loading="isLoading"
      @close="showRecordDeliveryModal = false"
      @create="handleRecordDelivery"
    />
  </div>
</template>
