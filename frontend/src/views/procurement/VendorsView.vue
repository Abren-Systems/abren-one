<script setup lang="ts">
import { ref } from "vue";
import { useProcurement } from "@/composables/useProcurement";
import PageShell from "@/components/common/PageShell.vue";
import VendorsTable from "@/components/procurement/VendorsTable.vue";
import CreateVendorModal from "@/components/procurement/CreateVendorModal.vue";

const { vendors, isLoading, errorMessage, successMessage, createVendor, clearMessages } =
  useProcurement("vendors");

const isCreating = ref(false);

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
    <VendorsTable :vendors="vendors" @create-vendor="isCreating = true" />

    <CreateVendorModal
      :show="isCreating"
      :is-loading="isLoading"
      @close="isCreating = false"
      @submit="handleSubmit"
    />
  </PageShell>
</template>
