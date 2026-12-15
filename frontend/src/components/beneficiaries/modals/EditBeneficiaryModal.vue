<script setup lang="ts">
import { ref, watch } from "vue";
import type { Beneficiary, UpdateBeneficiaryPayload } from "@/types/beneficiary";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  beneficiary: Beneficiary | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "save", id: string, payload: UpdateBeneficiaryPayload): void;
}>();

const firstName = ref("");
const lastName = ref("");
const householdName = ref("");
const status = ref<"active" | "suspended" | "graduated" | "archived">("active");
const vulnLevel = ref<"low" | "medium" | "high" | "critical">("medium");
const contactPhone = ref("");
const contactAddress = ref("");
const notes = ref("");

function syncFromBeneficiary(b: Beneficiary | null) {
  if (!b) return;
  firstName.value = b.first_name || "";
  lastName.value = b.last_name || "";
  householdName.value = b.household_name || "";
  status.value = (b.status as typeof status.value) || "active";
  vulnLevel.value = (b.vulnerability_level as typeof vulnLevel.value) || "medium";
  contactPhone.value = b.contact_phone || "";
  contactAddress.value = b.contact_address || "";
  notes.value = b.notes || "";
}

watch(
  () => [props.open, props.beneficiary] as const,
  ([isOpen, ben]) => {
    if (isOpen && ben) {
      syncFromBeneficiary(ben);
    }
  },
  { immediate: true }
);

function handleSubmit() {
  if (!props.beneficiary) return;
  const isHousehold = props.beneficiary.beneficiary_type === "household";
  if (isHousehold && !householdName.value.trim()) return;
  if (!isHousehold && (!firstName.value.trim() || !lastName.value.trim())) return;

  emit("save", props.beneficiary.id, {
    first_name: isHousehold ? undefined : firstName.value.trim(),
    last_name: isHousehold ? undefined : lastName.value.trim(),
    household_name: isHousehold ? householdName.value.trim() : undefined,
    status: status.value,
    vulnerability_level: vulnLevel.value,
    contact_phone: contactPhone.value.trim(),
    contact_address: contactAddress.value.trim(),
    notes: notes.value.trim(),
  });
}
</script>

<template>
  <ModalDialog
    :show="open"
    :title="beneficiary ? `Edit ${beneficiary.display_name}` : 'Edit Beneficiary'"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <form v-if="beneficiary" @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-ben-status">Status *</label>
          <select
            id="edit-ben-status"
            v-model="status"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.status }"
            required
          >
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="graduated">Graduated</option>
            <option value="archived">Archived</option>
          </select>
          <FormFieldError :error="fieldErrors?.status" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-ben-vuln">Vulnerability Level *</label>
          <select
            id="edit-ben-vuln"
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

      <div v-if="beneficiary.beneficiary_type === 'household'" class="form-group mb-0">
        <label class="form-label" for="edit-hh-name">Household / Family Name *</label>
        <input
          id="edit-hh-name"
          v-model="householdName"
          type="text"
          required
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.household_name }"
        />
        <FormFieldError :error="fieldErrors?.household_name" />
      </div>

      <div v-else class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-ben-first">First Name *</label>
          <input
            id="edit-ben-first"
            v-model="firstName"
            type="text"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.first_name }"
          />
          <FormFieldError :error="fieldErrors?.first_name" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-ben-last">Last Name *</label>
          <input
            id="edit-ben-last"
            v-model="lastName"
            type="text"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.last_name }"
          />
          <FormFieldError :error="fieldErrors?.last_name" />
        </div>
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-ben-phone">Phone Contact</label>
          <input
            id="edit-ben-phone"
            v-model="contactPhone"
            type="text"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.contact_phone }"
          />
          <FormFieldError :error="fieldErrors?.contact_phone" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-ben-address">Address</label>
          <input
            id="edit-ben-address"
            v-model="contactAddress"
            type="text"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.contact_address }"
          />
          <FormFieldError :error="fieldErrors?.contact_address" />
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="edit-ben-notes">Case Notes</label>
        <textarea
          id="edit-ben-notes"
          v-model="notes"
          rows="2"
          class="form-textarea"
          :class="{ 'border-error!': fieldErrors?.notes }"
        ></textarea>
        <FormFieldError :error="fieldErrors?.notes" />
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
            (beneficiary.beneficiary_type === 'household'
              ? !householdName.trim()
              : !firstName.trim() || !lastName.trim())
          "
        >
          {{ isLoading ? "Saving..." : "Save Changes" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
