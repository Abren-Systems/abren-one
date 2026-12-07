<script setup lang="ts">
import { ref, watch } from "vue";
import type { CreateDonorPayload } from "@/types/fundraising";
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
  (e: "create", payload: CreateDonorPayload): void;
}>();

const name = ref("");
const donorType = ref("foundation");
const email = ref("");
const phone = ref("");

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      name.value = "";
      donorType.value = "foundation";
      email.value = "";
      phone.value = "";
    }
  }
);

function handleSubmit() {
  if (!name.value.trim()) return;

  emit("create", {
    name: name.value.trim(),
    donor_type: donorType.value,
    email: email.value.trim() || undefined,
    phone: phone.value.trim() || undefined,
  });
}
</script>

<template>
  <ModalDialog :show="open" title="New Donor" :error-message="errorMessage" @close="emit('close')">
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-group mb-0">
        <label class="form-label" for="donor-name">Donor Name *</label>
        <input
          id="donor-name"
          v-model="name"
          type="text"
          placeholder="e.g. Global Humanitarian Foundation"
          required
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.name }"
        />
        <FormFieldError :error="fieldErrors?.name" />
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="donor-type">Donor Classification *</label>
          <select
            id="donor-type"
            v-model="donorType"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.donor_type }"
            required
          >
            <option value="foundation">Foundation</option>
            <option value="individual">Individual Supporter</option>
            <option value="corporation">Corporation / CSR</option>
            <option value="government">Government / Multilateral</option>
          </select>
          <FormFieldError :error="fieldErrors?.donor_type" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="donor-phone">Phone Number</label>
          <input
            id="donor-phone"
            v-model="phone"
            type="tel"
            placeholder="+1 (555) 000-0000"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.phone }"
          />
          <FormFieldError :error="fieldErrors?.phone" />
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="donor-email">Official Contact Email</label>
        <input
          id="donor-email"
          v-model="email"
          type="email"
          placeholder="grants@foundation.org"
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.email }"
        />
        <FormFieldError :error="fieldErrors?.email" />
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
          :disabled="isLoading || !name.trim()"
        >
          {{ isLoading ? "Adding..." : "Add Donor" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
