<script setup lang="ts">
import { ref, watch } from "vue";
import type { CreateGLAccountPayload } from "@/types/finance";
import { useCurrencySettings } from "@/composables/useCurrencySettings";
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
  (e: "create", payload: CreateGLAccountPayload): void;
}>();

const code = ref("");
const name = ref("");
const accountType = ref<"asset" | "liability" | "equity" | "revenue" | "expense">("asset");
const { baseCurrency } = useCurrencySettings();
const currency = ref(baseCurrency.value);
const description = ref("");

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      code.value = "";
      name.value = "";
      accountType.value = "asset";
      currency.value = baseCurrency.value;
      description.value = "";
    }
  }
);

function handleSubmit() {
  if (!code.value.trim() || !name.value.trim()) return;

  emit("create", {
    code: code.value.trim(),
    name: name.value.trim(),
    account_type: accountType.value,
    currency: currency.value,
    description: description.value.trim(),
  });
}
</script>

<template>
  <ModalDialog :show="open" title="New Account" :error-message="errorMessage" @close="emit('close')">
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="acc-code">Account Code *</label>
          <input
            id="acc-code"
            v-model="code"
            type="text"
            placeholder="e.g. 1010, 1200, 5100"
            required
            class="form-input font-mono"
            :class="{ 'border-error!': fieldErrors?.code }"
          />
          <FormFieldError :error="fieldErrors?.code" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="acc-type">Classification *</label>
          <select
            id="acc-type"
            v-model="accountType"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.account_type }"
            required
          >
            <option value="asset">Asset (Debit balance)</option>
            <option value="liability">Liability (Credit balance)</option>
            <option value="equity">Equity (Credit balance)</option>
            <option value="revenue">Revenue (Credit balance)</option>
            <option value="expense">Expense (Debit balance)</option>
          </select>
          <FormFieldError :error="fieldErrors?.account_type" />
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="acc-name">Account Name *</label>
        <input
          id="acc-name"
          v-model="name"
          type="text"
          placeholder="e.g. Operating Bank Account, Program Relief Inventory"
          required
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.name }"
        />
        <FormFieldError :error="fieldErrors?.name" />
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="acc-curr">Currency *</label>
          <select
            id="acc-curr"
            v-model="currency"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.currency }"
          >
            <option value="USD">USD - US Dollar</option>
            <option value="EUR">EUR - Euro</option>
            <option value="GBP">GBP - British Pound</option>
            <option value="ETB">ETB - Ethiopian Birr</option>
          </select>
          <FormFieldError :error="fieldErrors?.currency" />
        </div>

        <div class="form-group mb-0 flex-2 min-w-50">
          <label class="form-label" for="acc-desc">Description (Optional)</label>
          <input
            id="acc-desc"
            v-model="description"
            type="text"
            placeholder="Purpose or restrictions on this account"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.description }"
          />
          <FormFieldError :error="fieldErrors?.description" />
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
          :disabled="isLoading || !code.trim() || !name.trim()"
        >
          {{ isLoading ? "Creating..." : "Create Account" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
