<script setup lang="ts">
import { ref } from "vue";
import { useProcurement } from "@/composables/useProcurement";
import type { Vendor } from "@/types/procurement";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import VendorsTable from "@/components/procurement/VendorsTable.vue";
import CreateVendorModal from "@/components/procurement/CreateVendorModal.vue";

const {
  vendors,
  isLoading,
  errorMessage,
  successMessage,
  createVendor,
  deactivateVendor,
  clearMessages,
} = useProcurement("vendors");

const isCreating = ref(false);
const vendorPendingDeactivate = ref<Vendor | null>(null);

async function confirmDeactivate() {
  if (!vendorPendingDeactivate.value) return;
  try {
    await deactivateVendor(vendorPendingDeactivate.value.id);
    vendorPendingDeactivate.value = null;
  } catch {
    // Handled by composable
  }
}

async function handleSubmit(payload: unknown) {
  try {
    await createVendor(payload);
    isCreating.value = false;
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
    :is-empty="vendors.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <VendorsTable
      :vendors="vendors"
      @create-vendor="isCreating = true"
      @deactivate-vendor="vendorPendingDeactivate = $event"
    />

    <CreateVendorModal
      :show="isCreating"
      :is-loading="isLoading"
      @close="isCreating = false"
      @submit="handleSubmit"
    />

    <ModalDialog
      :show="!!vendorPendingDeactivate"
      title="Deactivate Supplier"
      max-width="440px"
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
