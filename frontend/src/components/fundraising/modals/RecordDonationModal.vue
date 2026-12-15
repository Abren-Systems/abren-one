<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { fundraisingApi } from "@/api/modules/fundraising";
import type { Donor, Grant, RecordDonationPayload } from "@/types/fundraising";
import { useCurrencySettings } from "@/composables/useCurrencySettings";
import AsyncLookupSelect, { type LookupOption } from "@/components/common/AsyncLookupSelect.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  donors: Donor[];
  grants?: Grant[];
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "create", payload: RecordDonationPayload): void;
}>();

const donorId = ref("");
const amount = ref("");
const { baseCurrency } = useCurrencySettings();
const currency = ref(baseCurrency.value);
const paymentMethod = ref("bank_transfer");
const reference = ref("");
const grantId = ref("");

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

const grantOptions = computed<LookupOption[]>(() =>
  (props.grants || []).map((g) => ({
    value: g.id,
    label: `${g.title} (${g.reference_code})`,
  }))
);

async function searchGrants(search: string): Promise<LookupOption[]> {
  const res = await fundraisingApi.getGrants({ search, limit: 50 });
  return res.results.map((g) => ({
    value: g.id,
    label: `${g.title} (${g.reference_code})`,
  }));
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      donorId.value = props.donors[0]?.id || "";
      amount.value = "";
      currency.value = baseCurrency.value;
      paymentMethod.value = "bank_transfer";
      reference.value = "";
      grantId.value = "";
    }
  }
);

function handleSubmit() {
  if (!donorId.value || !amount.value) return;

  emit("create", {
    donor_id: donorId.value,
    amount: Number(amount.value),
    currency: currency.value,
    payment_method: paymentMethod.value,
    reference: reference.value.trim() || undefined,
    grant_id: grantId.value || null,
  });
}
</script>

<template>
  <ModalDialog :show="open" title="Record Donation" :error-message="errorMessage" @close="emit('close')">
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-group mb-0">
        <label class="form-label" for="don-donor">Donor *</label>
        <AsyncLookupSelect
          id="don-donor"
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

      <div class="form-row">
        <div class="form-group mb-0 flex-2 min-w-45">
          <label class="form-label" for="don-amount">Contribution Amount *</label>
          <input
            id="don-amount"
            v-model="amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="e.g. 25000.00"
            required
            class="form-input font-mono"
            :class="{ 'border-error!': fieldErrors?.amount }"
          />
          <FormFieldError :error="fieldErrors?.amount" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="don-curr">Currency</label>
          <select
            id="don-curr"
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
          <label class="form-label" for="don-method">Payment Channel *</label>
          <select
            id="don-method"
            v-model="paymentMethod"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.payment_method }"
            required
          >
            <option value="bank_transfer">Direct Bank Transfer</option>
            <option value="cash">Cash / Petty</option>
            <option value="check">Bank Check</option>
            <option value="online">Online / Wire</option>
          </select>
          <FormFieldError :error="fieldErrors?.payment_method" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="don-ref">Transaction / Check Ref</label>
          <input
            id="don-ref"
            v-model="reference"
            type="text"
            placeholder="e.g. WIRE-849202"
            class="form-input font-mono"
            :class="{ 'border-error!': fieldErrors?.reference }"
          />
          <FormFieldError :error="fieldErrors?.reference" />
        </div>
      </div>

      <div class="form-group mb-0" v-if="grants && grants.length > 0">
        <label class="form-label" for="don-grant">Linked Grant (Optional)</label>
        <AsyncLookupSelect
          id="don-grant"
          v-model="grantId"
          :options="grantOptions"
          :fetch-options="searchGrants"
          placeholder="None (Unrestricted General Contribution)"
          search-placeholder="Search grants..."
          :allow-empty="true"
          :invalid="Boolean(fieldErrors?.grant_id)"
        />
        <FormFieldError :error="fieldErrors?.grant_id" />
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
          :disabled="isLoading || !donorId || !amount"
        >
          {{ isLoading ? "Recording..." : "Record Donation" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
