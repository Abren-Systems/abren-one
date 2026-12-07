<script setup lang="ts">
import { ref } from "vue";
import { useBeneficiaries } from "@/composables/useBeneficiaries";
import type { RegisterBeneficiaryPayload } from "@/types/beneficiary";
import PageShell from "@/components/common/PageShell.vue";
import BeneficiariesTable from "@/components/beneficiaries/BeneficiariesTable.vue";
import RegisterBeneficiaryModal from "@/components/beneficiaries/modals/RegisterBeneficiaryModal.vue";

const {
  beneficiaries,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  registerBeneficiary,
  clearMessages,
} = useBeneficiaries("beneficiaries");

const showRegisterModal = ref(false);

function openRegisterModal() {
  clearMessages();
  showRegisterModal.value = true;
}

async function handleRegister(payload: RegisterBeneficiaryPayload) {
  try {
    await registerBeneficiary(payload);
    showRegisterModal.value = false;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Profiles"
    subtitle="Recipient profiles, household records, and vulnerability levels."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="beneficiaries.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <BeneficiariesTable
      :beneficiaries="beneficiaries"
      :is-loading="isLoading"
      @open-register="openRegisterModal"
    />

    <RegisterBeneficiaryModal
      :open="showRegisterModal"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showRegisterModal = false"
      @create="handleRegister"
    />
  </PageShell>
</template>
