<script setup lang="ts">
import { ref, watch } from "vue";
import type { Vendor } from "@/types/procurement";
import { useCurrencySettings } from "@/composables/useCurrencySettings";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  show: boolean;
  vendor?: Vendor | null;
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
      vendor_type: "goods" | "services" | "consulting";
      tax_id: string;
      default_payment_terms: string;
      contact_name: string;
      email: string;
      phone?: string;
      address?: string;
      default_currency?: string;
      verification_status?: "unverified" | "verified" | "suspended";
      notes?: string;
    }
  ): void;
}>();

const vendorName = ref("");
const vendorType = ref<"goods" | "services" | "consulting">("goods");
const vendorTaxId = ref("");
const vendorTerms = ref("Net 30");
const vendorContact = ref("");
const vendorEmail = ref("");
const vendorPhone = ref("");
const vendorAddress = ref("");
const { baseCurrency } = useCurrencySettings();
const vendorCurrency = ref(baseCurrency.value);
const vendorVerification = ref<"unverified" | "verified" | "suspended">("unverified");
const vendorNotes = ref("");

watch(
  () => [props.show, props.vendor] as const,
  ([isShown, vendor]) => {
    if (!isShown) return;
    if (vendor) {
      vendorName.value = vendor.name || "";
      vendorType.value = (vendor.vendor_type as typeof vendorType.value) || "goods";
      vendorTaxId.value = vendor.tax_id || "";
      vendorTerms.value = vendor.default_payment_terms || "";
      vendorContact.value = vendor.contact_name || "";
      vendorEmail.value = vendor.email || "";
      vendorPhone.value = vendor.phone || "";
      vendorAddress.value = vendor.address || "";
      vendorCurrency.value = vendor.default_currency || baseCurrency.value;
      vendorVerification.value =
        (vendor.verification_status as typeof vendorVerification.value) || "unverified";
      vendorNotes.value = vendor.notes || "";
    } else {
      vendorName.value = "";
      vendorType.value = "goods";
      vendorTaxId.value = "";
      vendorTerms.value = "Net 30";
      vendorContact.value = "";
      vendorEmail.value = "";
      vendorPhone.value = "";
      vendorAddress.value = "";
      vendorCurrency.value = baseCurrency.value;
      vendorVerification.value = "unverified";
      vendorNotes.value = "";
    }
  },
  { immediate: true }
);

function onSubmit(): void {
  const name = vendorName.value.trim();
  if (!name) return;

  emit("submit", {
    name,
    vendor_type: vendorType.value,
    tax_id: vendorTaxId.value,
    default_payment_terms: vendorTerms.value,
    contact_name: vendorContact.value,
    email: vendorEmail.value,
    ...(props.vendor
      ? {
          phone: vendorPhone.value,
          address: vendorAddress.value,
          default_currency: vendorCurrency.value.trim().toUpperCase() || baseCurrency.value,
          verification_status: vendorVerification.value,
          notes: vendorNotes.value,
        }
      : {}),
  });
}
</script>

<template>
  <ModalDialog
    :show="show"
    :title="vendor ? 'Edit Vendor' : 'New Vendor'"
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

      <template v-if="vendor">
        <div class="form-row">
          <div class="form-group mb-0 flex-1 min-w-35">
            <label class="form-label">Verification Status</label>
            <select
              v-model="vendorVerification"
              class="form-select"
              :class="{ 'border-error!': fieldErrors?.verification_status }"
            >
              <option value="unverified">Unverified</option>
              <option value="verified">Verified</option>
              <option value="suspended">Suspended</option>
            </select>
            <FormFieldError :error="fieldErrors?.verification_status" />
          </div>
          <div class="form-group mb-0 flex-1 min-w-35">
            <label class="form-label">Default Currency</label>
            <input
              v-model="vendorCurrency"
              type="text"
              maxlength="3"
              class="form-input uppercase"
              :class="{ 'border-error!': fieldErrors?.default_currency }"
            />
            <FormFieldError :error="fieldErrors?.default_currency" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group mb-0 flex-1 min-w-35">
            <label class="form-label">Phone</label>
            <input
              v-model="vendorPhone"
              type="text"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.phone }"
            />
            <FormFieldError :error="fieldErrors?.phone" />
          </div>
          <div class="form-group mb-0 flex-1 min-w-35">
            <label class="form-label">Address</label>
            <input
              v-model="vendorAddress"
              type="text"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.address }"
            />
            <FormFieldError :error="fieldErrors?.address" />
          </div>
        </div>
        <div class="form-group mb-0">
          <label class="form-label">Vendor Notes</label>
          <textarea
            v-model="vendorNotes"
            rows="3"
            class="form-textarea"
            :class="{ 'border-error!': fieldErrors?.notes }"
          ></textarea>
          <FormFieldError :error="fieldErrors?.notes" />
        </div>
      </template>
    </form>

    <template #footer>
      <button type="button" class="btn btn-secondary" @click="emit('close')">Cancel</button>
      <button
        type="submit"
        form="create-vendor-form"
        class="btn btn-primary"
        :disabled="isLoading || !vendorName.trim()"
      >
        {{ vendor ? "Save Changes" : "Save Vendor" }}
      </button>
    </template>
  </ModalDialog>
</template>
