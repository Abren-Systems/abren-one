<script setup lang="ts">
import { ref } from "vue";
import { parseApiError } from "@/api/client";
import { beneficiariesApi } from "@/api/modules/beneficiaries";
import { useBeneficiaries } from "@/composables/useBeneficiaries";
import type {
  Beneficiary,
  RegisterBeneficiaryPayload,
  UpdateBeneficiaryPayload,
} from "@/types/beneficiary";
import PageShell from "@/components/common/PageShell.vue";
import BeneficiariesTable from "@/components/beneficiaries/BeneficiariesTable.vue";
import RegisterBeneficiaryModal from "@/components/beneficiaries/modals/RegisterBeneficiaryModal.vue";
import EditBeneficiaryModal from "@/components/beneficiaries/modals/EditBeneficiaryModal.vue";

const {
  beneficiaries,
  beneficiariesLoaded,
  beneficiariesPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  registerBeneficiary,
  updateBeneficiary,
  clearMessages,
} = useBeneficiaries("beneficiaries");

const showRegisterModal = ref(false);
const showEditModal = ref(false);
const editingBeneficiary = ref<Beneficiary | null>(null);

function openRegisterModal() {
  clearMessages();
  showRegisterModal.value = true;
}

async function openEditModal(ben: Beneficiary) {
  clearMessages();
  try {
    editingBeneficiary.value = await beneficiariesApi.getBeneficiary(ben.id);
    showEditModal.value = true;
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load beneficiary profile.").message;
  }
}

async function handleRegister(payload: RegisterBeneficiaryPayload) {
  try {
    await registerBeneficiary(payload);
    showRegisterModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleSaveEdit(id: string, payload: UpdateBeneficiaryPayload) {
  try {
    await updateBeneficiary(id, payload);
    showEditModal.value = false;
    editingBeneficiary.value = null;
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
    :is-empty="!beneficiariesLoaded && beneficiaries.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <BeneficiariesTable
      :beneficiaries="beneficiaries"
      :page="beneficiariesPagination.page"
      :page-size="beneficiariesPagination.pageSize"
      :total-items="beneficiariesPagination.totalItems"
      :is-loading="isLoading"
      @update:page="beneficiariesPagination.setPage"
      @update:page-size="beneficiariesPagination.setPageSize"
      @filters-change="beneficiariesPagination.setFilters"
      @initial-filters="beneficiariesPagination.initFilters"
      @open-register="openRegisterModal"
      @edit-beneficiary="openEditModal"
    />

    <RegisterBeneficiaryModal
      :open="showRegisterModal"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showRegisterModal = false"
      @create="handleRegister"
    />

    <EditBeneficiaryModal
      :open="showEditModal"
      :beneficiary="editingBeneficiary"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @save="handleSaveEdit"
    />
  </PageShell>
</template>
