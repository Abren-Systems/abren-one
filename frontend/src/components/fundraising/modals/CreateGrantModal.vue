<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { fundraisingApi } from "@/api/modules/fundraising";
import type { CreateGrantPayload, Donor } from "@/types/fundraising";
import { useCurrencySettings } from "@/composables/useCurrencySettings";
import AsyncLookupSelect, { type LookupOption } from "@/components/common/AsyncLookupSelect.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  donors: Donor[];
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "create", payload: CreateGrantPayload): void;
}>();

const donorId = ref("");
const title = ref("");
const referenceCode = ref("");
const totalAmount = ref("");
const { baseCurrency } = useCurrencySettings();
const currency = ref(baseCurrency.value);
const startDate = ref(new Date().toISOString().split("T")[0]);
const endDate = ref("");

const donorOptions = computed<LookupOption[]>(() =>
  props.donors.map((d) => ({
    value: d.id,
    label: `${d.name} (${d.donor_type})`,
  }))
);

async function searchDonors(search: string): Promise<LookupOption[]> {
  const res = await fundraisingApi.getDonors({ search, limit: 50 });
  return res.results.map((d) => ({
    value: d.id,
    label: `${d.name} (${d.donor_type})`,
  }));
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      donorId.value = props.donors[0]?.id || "";
      title.value = "";
      referenceCode.value = "";
      totalAmount.value = "";
      currency.value = baseCurrency.value;
      startDate.value = new Date().toISOString().split("T")[0];
      endDate.value = "";
    }
  }
);

function handleSubmit() {
  if (!donorId.value || !title.value.trim() || !referenceCode.value.trim() || !totalAmount.value || !startDate.value || !endDate.value) {
    return;
  }

  emit("create", {
    donor_id: donorId.value,
    title: title.value.trim(),
    reference_code: referenceCode.value.trim(),
    total_amount: Number(totalAmount.value),
    currency: currency.value,
    start_date: startDate.value,
    end_date: endDate.value,
  });
}
</script>

<template>
  <ModalDialog :show="open" title="New Grant" :error-message="errorMessage" @close="emit('close')">
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-group mb-0">
        <label class="form-label" for="grant-donor">Donor *</label>
        <AsyncLookupSelect
          id="grant-donor"
          v-model="donorId"
          :options="donorOptions"
          :fetch-options="searchDonors"
          placeholder="Select Donor"
          search-placeholder="Search donors..."
          :invalid="Boolean(fieldErrors?.donor_id)"
          required
        />
        <FormFieldError :error="fieldErrors?.donor_id" />
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="grant-title">Grant Agreement Title *</label>
        <input
          id="grant-title"
          v-model="title"
          type="text"
          placeholder="e.g. Emergency Food Security Window 2026"
          required
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.title }"
        />
        <FormFieldError :error="fieldErrors?.title" />
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="grant-ref">Reference Code *</label>
          <input
            id="grant-ref"
            v-model="referenceCode"
            type="text"
            placeholder="e.g. GR-2026-ECHO-01"
            required
            class="form-input font-mono"
            :class="{ 'border-error!': fieldErrors?.reference_code }"
          />
          <FormFieldError :error="fieldErrors?.reference_code" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="grant-amount">Total Commitment *</label>
          <input
            id="grant-amount"
            v-model="totalAmount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="e.g. 500000.00"
            required
            class="form-input font-mono"
            :class="{ 'border-error!': fieldErrors?.total_amount }"
          />
          <FormFieldError :error="fieldErrors?.total_amount" />
        </div>

        <div class="form-group mb-0 w-22.5">
          <label class="form-label" for="grant-curr">Currency</label>
          <select
            id="grant-curr"
            v-model="currency"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.currency }"
          >
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
            <option value="ETB">ETB</option>
          </select>
          <FormFieldError :error="fieldErrors?.currency" />
        </div>
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="grant-start">Start Date *</label>
          <input
            id="grant-start"
            v-model="startDate"
            type="date"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.start_date }"
          />
          <FormFieldError :error="fieldErrors?.start_date" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="grant-end">End Date *</label>
          <input
            id="grant-end"
            v-model="endDate"
            type="date"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.end_date }"
          />
          <FormFieldError :error="fieldErrors?.end_date" />
        </div>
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
          :disabled="isLoading || !donorId || !title.trim() || !referenceCode.trim() || !totalAmount || !startDate || !endDate"
        >
          {{ isLoading ? "Creating..." : "Create Grant" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
