<script setup lang="ts">
import { ref } from "vue";
import { parseApiError } from "@/api/client";
import { procurementApi } from "@/api/modules/procurement";
import { useProcurement } from "@/composables/useProcurement";
import type { UpdateVendorPayload, Vendor } from "@/types/procurement";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import VendorsTable from "@/components/procurement/VendorsTable.vue";
import CreateVendorModal from "@/components/procurement/CreateVendorModal.vue";

const {
  vendors,
  vendorsLoaded,
  vendorsPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createVendor,
  updateVendor,
  deactivateVendor,
  clearMessages,
} = useProcurement("vendors");

const showVendorModal = ref(false);
const editingVendor = ref<Vendor | null>(null);
const vendorPendingDeactivate = ref<Vendor | null>(null);

function openCreateModal() {
  clearMessages();
  editingVendor.value = null;
  showVendorModal.value = true;
}

async function openEditModal(vendor: Vendor) {
  clearMessages();
  try {
    editingVendor.value = await procurementApi.getVendor(vendor.id);
    showVendorModal.value = true;
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load vendor details.").message;
  }
}

function openDeactivateModal(vendor: Vendor) {
  clearMessages();
  vendorPendingDeactivate.value = vendor;
}

async function confirmDeactivate() {
  if (!vendorPendingDeactivate.value) return;
  try {
    await deactivateVendor(vendorPendingDeactivate.value.id);
    vendorPendingDeactivate.value = null;
  } catch {
    // Handled by composable
  }
}

async function handleSubmit(payload: UpdateVendorPayload) {
  try {
    if (editingVendor.value) {
      await updateVendor(editingVendor.value.id, payload);
    } else {
      await createVendor(payload);
    }
    showVendorModal.value = false;
    editingVendor.value = null;
  } catch {
    // Handled by composable
  }
}
</script>

<template>
  <PageShell
    title="Vendors"
    subtitle="Directory of verified commercial suppliers."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!vendorsLoaded && vendors.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <VendorsTable
      :vendors="vendors"
      :page="vendorsPagination.page"
      :page-size="vendorsPagination.pageSize"
      :total-items="vendorsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="vendorsPagination.setPage"
      @update:page-size="vendorsPagination.setPageSize"
      @filters-change="vendorsPagination.setFilters"
      @initial-filters="vendorsPagination.initFilters"
      @create-vendor="openCreateModal"
      @edit-vendor="openEditModal"
      @deactivate-vendor="openDeactivateModal"
    />

    <CreateVendorModal
      :show="showVendorModal"
      :vendor="editingVendor"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showVendorModal = false"
      @submit="handleSubmit"
    />

    <ModalDialog
      :show="!!vendorPendingDeactivate"
      title="Deactivate Supplier"
      max-width="440px"
      :error-message="errorMessage"
      @close="vendorPendingDeactivate = null"
    >
      <p class="text-sm text-toned leading-relaxed">
        Are you sure you want to deactivate <strong>{{ vendorPendingDeactivate?.name }}</strong>?
        Deactivated suppliers cannot be selected on new purchase orders.
      </p>
      <template #footer>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isLoading"
          @click="vendorPendingDeactivate = null"
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn btn-danger"
          :disabled="isLoading"
          @click="confirmDeactivate"
        >
          {{ isLoading ? "Deactivating..." : "Deactivate Supplier" }}
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
