<script setup lang="ts">
import { ref, watch } from "vue";
import type { RegisterBeneficiaryPayload } from "@/types/beneficiary";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "create", payload: RegisterBeneficiaryPayload): void;
}>();

const benType = ref<"individual" | "household" | "community">("individual");
const firstName = ref("");
const lastName = ref("");
const householdName = ref("");
const idNumber = ref("");
const vulnLevel = ref<"low" | "medium" | "high" | "critical">("medium");
const contactPhone = ref("");
const contactAddress = ref("");

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      benType.value = "individual";
      firstName.value = "";
      lastName.value = "";
      householdName.value = "";
      idNumber.value = "";
      vulnLevel.value = "medium";
      contactPhone.value = "";
      contactAddress.value = "";
    }
  }
);

function handleSubmit() {
  if (benType.value === "household" && !householdName.value.trim()) return;
  if (benType.value !== "household" && (!firstName.value.trim() || !lastName.value.trim())) return;

  emit("create", {
    beneficiary_type: benType.value,
    first_name: benType.value !== "household" ? firstName.value.trim() : undefined,
    last_name: benType.value !== "household" ? lastName.value.trim() : undefined,
    household_name: benType.value === "household" ? householdName.value.trim() : undefined,
    identification_number: idNumber.value.trim() || undefined,
    vulnerability_level: vulnLevel.value,
    contact_phone: contactPhone.value.trim() || undefined,
    contact_address: contactAddress.value.trim() || undefined,
  });
}
</script>

<template>
  <ModalDialog :show="open" title="New Beneficiary" :error-message="errorMessage" @close="emit('close')">
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="ben-type">Recipient Type *</label>
          <select
            id="ben-type"
            v-model="benType"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.beneficiary_type }"
            required
          >
            <option value="individual">Individual</option>
            <option value="household">Household</option>
            <option value="community">Community / Group</option>
          </select>
          <FormFieldError :error="fieldErrors?.beneficiary_type" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="ben-vuln">Vulnerability Level *</label>
          <select
            id="ben-vuln"
            v-model="vulnLevel"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.vulnerability_level }"
            required
          >
            <option value="low">Low Risk</option>
            <option value="medium">Medium Vulnerability</option>
            <option value="high">High Vulnerability</option>
            <option value="critical">Critical Emergency</option>
          </select>
          <FormFieldError :error="fieldErrors?.vulnerability_level" />
        </div>
      </div>

      <div v-if="benType === 'household'" class="form-group mb-0">
        <label class="form-label" for="hh-name">Household / Family Name *</label>
        <input
          id="hh-name"
          v-model="householdName"
          type="text"
          placeholder="e.g. Warsame Family Household"
          required
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.household_name }"
        />
        <FormFieldError :error="fieldErrors?.household_name" />
      </div>

      <div v-else class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="first-name">First Name *</label>
          <input
            id="first-name"
            v-model="firstName"
            type="text"
            placeholder="e.g. Halima"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.first_name }"
          />
          <FormFieldError :error="fieldErrors?.first_name" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="last-name">Last Name *</label>
          <input
            id="last-name"
            v-model="lastName"
            type="text"
            placeholder="e.g. Ahmed"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.last_name }"
          />
          <FormFieldError :error="fieldErrors?.last_name" />
        </div>
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="id-number">National ID / Ration Card #</label>
          <input
            id="id-number"
            v-model="idNumber"
            type="text"
            placeholder="e.g. ID-8942-A"
            class="form-input font-mono"
            :class="{ 'border-error!': fieldErrors?.identification_number }"
          />
          <FormFieldError :error="fieldErrors?.identification_number" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="contact-phone">Contact Phone</label>
          <input
            id="contact-phone"
            v-model="contactPhone"
            type="tel"
            placeholder="+251 91 123 4567"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.contact_phone }"
          />
          <FormFieldError :error="fieldErrors?.contact_phone" />
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="contact-address">Location / Camp / Kebele Address</label>
        <input
          id="contact-address"
          v-model="contactAddress"
          type="text"
          placeholder="e.g. Sector 4, Block B, Dolo Ado Camp"
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.contact_address }"
        />
        <FormFieldError :error="fieldErrors?.contact_address" />
      </div>

      <div class="modal-actions">
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isLoading"
          @click="emit('close')"
        >
          Cancel
        </button>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="
            isLoading ||
            (benType === 'household' ? !householdName.trim() : !firstName.trim() || !lastName.trim())
          "
        >
          {{ isLoading ? "Saving..." : "Save Beneficiary" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
