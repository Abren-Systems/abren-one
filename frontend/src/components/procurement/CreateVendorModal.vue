<script setup lang="ts">
import { ref } from "vue";

defineProps<{
  show: boolean;
  isLoading: boolean;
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
  <div
    v-if="show"
    class="modal-backdrop fixed inset-0 bg-neutral-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4"
  >
    <div
      class="bg-default border border-default rounded-lg p-6 max-w-145 w-full shadow-xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto"
    >
      <div class="flex justify-between items-center">
        <h3 class="m-0 text-lg font-semibold text-highlighted">Add New Supplier / Vendor</h3>
        <button
          type="button"
          class="modal-close bg-transparent border-0 text-xl cursor-pointer text-muted hover:text-highlighted"
          @click="emit('close')"
        >
          ✕
        </button>
      </div>
      <div class="flex flex-col gap-4">
        <div class="form-row">
          <div class="form-group mb-0 flex-2 min-w-45">
            <label class="form-label">Vendor Name</label>
            <input
              v-model="vendorName"
              type="text"
              placeholder="e.g. Acme Pharmaceuticals Ltd"
              class="form-input"
            />
          </div>
          <div class="form-group mb-0 flex-1 min-w-35">
            <label class="form-label">Classification</label>
            <select v-model="vendorType" class="form-select">
              <option value="goods">Goods Supplier</option>
              <option value="services">Service Contractor</option>
              <option value="consulting">Professional Consulting</option>
            </select>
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
            />
          </div>
          <div class="form-group mb-0 flex-1 min-w-35">
            <label class="form-label">Default Terms</label>
            <input
              v-model="vendorTerms"
              type="text"
              placeholder="e.g. Net 30"
              class="form-input"
            />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group mb-0 flex-1 min-w-35">
            <label class="form-label">Contact Person</label>
            <input v-model="vendorContact" type="text" class="form-input" />
          </div>
          <div class="form-group mb-0 flex-1 min-w-35">
            <label class="form-label">Email</label>
            <input v-model="vendorEmail" type="email" class="form-input" />
          </div>
        </div>
      </div>
      <div class="flex justify-end gap-3 mt-2 pt-4 border-t border-default">
        <button type="button" class="btn btn-secondary" @click="emit('close')">Cancel</button>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="isLoading || !vendorName"
          @click="onSubmit"
        >
          Save Supplier
        </button>
      </div>
    </div>
  </div>
</template>
