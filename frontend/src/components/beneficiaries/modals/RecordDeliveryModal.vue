<script setup lang="ts">
import { ref, watch } from "vue";
import type { ApiSchema } from "@/types/api";
import type { Beneficiary, RecordDeliveryPayload } from "@/types/beneficiary";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  beneficiaries: Beneficiary[];
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "create", payload: RecordDeliveryPayload): void;
}>();

const beneficiaryId = ref("");
const serviceType = ref<ApiSchema<"ServiceTypeEnum">>("food_assistance");
const deliveryDate = ref(new Date().toISOString().split("T")[0]);
const quantity = ref("1.00");
const unit = ref("kits");
const notes = ref("");

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      beneficiaryId.value = props.beneficiaries[0]?.id || "";
      serviceType.value = "food_assistance";
      deliveryDate.value = new Date().toISOString().split("T")[0];
      quantity.value = "1.00";
      unit.value = "kits";
      notes.value = "";
    }
  }
);

function handleSubmit() {
  if (!beneficiaryId.value || !deliveryDate.value || !quantity.value || !unit.value.trim()) return;

  emit("create", {
    beneficiary_id: beneficiaryId.value,
    service_type: serviceType.value,
    delivery_date: deliveryDate.value,
    quantity: Number(quantity.value),
    unit: unit.value.trim(),
    notes: notes.value.trim() || undefined,
  });
}
</script>

<template>
  <ModalDialog :show="open" title="Record Delivery" :error-message="errorMessage" @close="emit('close')">
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-group mb-0">
        <label class="form-label" for="del-ben">Recipient Beneficiary *</label>
        <select
          id="del-ben"
          v-model="beneficiaryId"
          class="form-select"
          :class="{ 'border-error!': fieldErrors?.beneficiary_id }"
          required
        >
          <option value="" disabled>Select Recipient</option>
          <option v-for="b in beneficiaries" :key="b.id" :value="b.id">
            {{ b.display_name }} ({{ b.beneficiary_type }} - {{ b.vulnerability_level }})
          </option>
        </select>
        <FormFieldError :error="fieldErrors?.beneficiary_id" />
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="del-type">Service / Aid Modality *</label>
          <select
            id="del-type"
            v-model="serviceType"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.service_type }"
            required
          >
            <option value="food_assistance">Food Assistance</option>
            <option value="medical_support">Medical Support</option>
            <option value="cash_transfer">Cash Transfer</option>
            <option value="education_training">Education & Training</option>
            <option value="shelter_wash">Shelter / WASH</option>
            <option value="legal_advocacy">Legal Advocacy</option>
            <option value="other">Other Humanitarian Aid</option>
          </select>
          <FormFieldError :error="fieldErrors?.service_type" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="del-date">Delivery Date *</label>
          <input
            id="del-date"
            v-model="deliveryDate"
            type="date"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.delivery_date }"
          />
          <FormFieldError :error="fieldErrors?.delivery_date" />
        </div>
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="del-qty">Disbursed Quantity *</label>
          <input
            id="del-qty"
            v-model="quantity"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="e.g. 5.00"
            required
            class="form-input font-mono"
            :class="{ 'border-error!': fieldErrors?.quantity }"
          />
          <FormFieldError :error="fieldErrors?.quantity" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="del-unit">Unit of Measure *</label>
          <input
            id="del-unit"
            v-model="unit"
            type="text"
            placeholder="e.g. rations, kits, MT, USD"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.unit }"
          />
          <FormFieldError :error="fieldErrors?.unit" />
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="del-notes">Distribution Notes / Waybill #</label>
        <input
          id="del-notes"
          v-model="notes"
          type="text"
          placeholder="e.g. Verification verified with fingerprint / ration token"
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.notes }"
        />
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
          :disabled="isLoading || !beneficiaryId || !quantity || !unit.trim()"
        >
          {{ isLoading ? "Recording..." : "Record Delivery" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
