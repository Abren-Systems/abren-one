<script setup lang="ts">
import { ref } from "vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

defineProps<{
  show: boolean;
  isLoading: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (
    e: "submit",
    payload: {
      name: string;
      vendor_type: string;
      tax_id: string;
      default_payment_terms: string;
      contact_name: string;
      email: string;
    }
  ): void;
}>();

const vendorName = ref("");
const vendorType = ref("goods");
const vendorTaxId = ref("");
const vendorTerms = ref("Net 30");
const vendorContact = ref("");
const vendorEmail = ref("");

function onSubmit(): void {
  emit("submit", {
    name: vendorName.value,
    vendor_type: vendorType.value,
    tax_id: vendorTaxId.value,
    default_payment_terms: vendorTerms.value,
    contact_name: vendorContact.value,
    email: vendorEmail.value,
  });
}
</script>

<template>
  <ModalDialog
    :show="show"
    title="New Vendor"
    max-width="580px"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <form id="create-vendor-form" @submit.prevent="onSubmit" class="flex flex-col gap-4">
      <div class="form-row">
        <div class="form-group mb-0 flex-2 min-w-45">
          <label class="form-label">Vendor Name</label>
          <input
            v-model="vendorName"
            type="text"
            placeholder="e.g. Acme Pharmaceuticals Ltd"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.name }"
          />
          <FormFieldError :error="fieldErrors?.name" />
        </div>
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label">Classification</label>
          <select
            v-model="vendorType"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.vendor_type }"
          >
            <option value="goods">Goods Supplier</option>
            <option value="services">Service Contractor</option>
            <option value="consulting">Professional Consulting</option>
          </select>
          <FormFieldError :error="fieldErrors?.vendor_type" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label">Tax ID / Registration</label>
          <input
            v-model="vendorTaxId"
            type="text"
            placeholder="TIN / VAT"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.tax_id }"
          />
          <FormFieldError :error="fieldErrors?.tax_id" />
        </div>
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label">Default Terms</label>
          <input
            v-model="vendorTerms"
            type="text"
            placeholder="e.g. Net 30"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.default_payment_terms }"
          />
          <FormFieldError :error="fieldErrors?.default_payment_terms" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label">Contact Person</label>
          <input
            v-model="vendorContact"
            type="text"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.contact_name }"
          />
          <FormFieldError :error="fieldErrors?.contact_name" />
        </div>
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label">Email</label>
          <input
            v-model="vendorEmail"
            type="email"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.email }"
          />
          <FormFieldError :error="fieldErrors?.email" />
        </div>
      </div>
    </form>

    <template #footer>
      <button type="button" class="btn btn-secondary" @click="emit('close')">Cancel</button>
      <button
        type="submit"
        form="create-vendor-form"
        class="btn btn-primary"
        :disabled="isLoading || !vendorName"
      >
        Save Vendor
      </button>
    </template>
  </ModalDialog>
</template>
