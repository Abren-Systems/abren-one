<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { financeApi } from "@/api/modules/finance";
import type { GLAccount, CreateJournalEntryPayload } from "@/types/finance";
import { useCurrencySettings } from "@/composables/useCurrencySettings";
import AsyncLookupSelect, { type LookupOption } from "@/components/common/AsyncLookupSelect.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  accounts: GLAccount[];
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "create", payload: CreateJournalEntryPayload): void;
}>();

const entryDate = ref(new Date().toISOString().split("T")[0]);
const memo = ref("");
const { baseCurrency } = useCurrencySettings();
const currency = ref(baseCurrency.value);
const postImmediately = ref(true);

interface FormLine {
  account_id: string;
  debit: number;
  credit: number;
  memo: string;
}

const lines = ref<FormLine[]>([
  { account_id: "", debit: 0, credit: 0, memo: "" },
  { account_id: "", debit: 0, credit: 0, memo: "" },
]);

const accountOptions = computed<LookupOption[]>(() =>
  props.accounts.map((acc) => ({
    value: acc.id,
    label: `${acc.code} - ${acc.name} (${acc.account_type})`,
  }))
);

async function searchAccounts(search: string): Promise<LookupOption[]> {
  const res = await financeApi.getGLAccounts({ search, limit: 50 });
  return res.results.map((acc) => ({
    value: acc.id,
    label: `${acc.code} - ${acc.name} (${acc.account_type})`,
  }));
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      entryDate.value = new Date().toISOString().split("T")[0];
      memo.value = "";
      currency.value = baseCurrency.value;
      postImmediately.value = true;
      lines.value = [
        {
          account_id: props.accounts[0]?.id || "",
          debit: 0,
          credit: 0,
          memo: "",
        },
        {
          account_id: props.accounts[1]?.id || "",
          debit: 0,
          credit: 0,
          memo: "",
        },
      ];
    }
  }
);

const lineTotalDebits = computed(() => {
  return lines.value.reduce((acc, l) => acc + (Number(l.debit) || 0), 0);
});

const lineTotalCredits = computed(() => {
  return lines.value.reduce((acc, l) => acc + (Number(l.credit) || 0), 0);
});

const isFormBalanced = computed(() => {
  return (
    lineTotalDebits.value > 0 &&
    Math.abs(lineTotalDebits.value - lineTotalCredits.value) < 0.001
  );
});

function addLine() {
  lines.value.push({ account_id: "", debit: 0, credit: 0, memo: "" });
}

function removeLine(index: number) {
  if (lines.value.length > 2) {
    lines.value.splice(index, 1);
  }
}

function handleSubmit() {
  if (!isFormBalanced.value || !memo.value.trim()) return;

  emit("create", {
    entry_date: entryDate.value,
    memo: memo.value.trim(),
    currency: currency.value,
    post_immediately: postImmediately.value,
    lines: lines.value.map((l) => ({
      account_id: l.account_id,
      debit: Number(l.debit) || 0,
      credit: Number(l.credit) || 0,
      memo: l.memo.trim(),
    })),
  });
}
</script>

<template>
  <ModalDialog
    :show="open"
    title="Record Journal Entry"
    max-width="760px"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="je-date">Date *</label>
          <input
            id="je-date"
            v-model="entryDate"
            type="date"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.entry_date }"
          />
          <FormFieldError :error="fieldErrors?.entry_date" />
        </div>

        <div class="form-group mb-0 flex-2 min-w-55">
          <label class="form-label" for="je-memo">Memo / Purpose *</label>
          <input
            id="je-memo"
            v-model="memo"
            type="text"
            placeholder="e.g. Allocation for emergency relief supplies"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.memo }"
          />
          <FormFieldError :error="fieldErrors?.memo" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-28">
          <label class="form-label" for="je-curr">Currency</label>
          <select
            id="je-curr"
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

      <div class="flex flex-col gap-3 p-4 bg-muted rounded-md border border-default">
        <div class="legs-header flex justify-between items-center">
          <span class="text-sm font-bold text-highlighted">Entry Legs (Double-Entry Balancing)</span>
          <button
            type="button"
            class="btn btn-sm btn-secondary"
            @click="addLine"
          >
            + Add Leg
          </button>
        </div>

        <FormFieldError :error="fieldErrors?.lines" />

        <div class="flex flex-col gap-2">
          <div
            v-for="(line, idx) in lines"
            :key="idx"
            class="line-row grid grid-cols-[2fr_1fr_1fr_1.5fr_36px] gap-2 items-start"
          >
            <div>
              <AsyncLookupSelect
                v-model="line.account_id"
                :options="accountOptions"
                :fetch-options="searchAccounts"
                placeholder="Select Account"
                search-placeholder="Search GL accounts..."
                :invalid="Boolean(fieldErrors?.[`lines[${idx}].account_id`])"
                required
              />
              <FormFieldError :error="fieldErrors?.[`lines[${idx}].account_id`]" />
            </div>

            <div class="amount-col">
              <input
                v-model.number="line.debit"
                type="number"
                step="0.01"
                min="0"
                placeholder="Debit"
                class="form-input font-mono text-right"
                :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].debit`] }"
                @focus="line.credit = 0"
              />
              <FormFieldError :error="fieldErrors?.[`lines[${idx}].debit`]" />
            </div>

            <div class="amount-col">
              <input
                v-model.number="line.credit"
                type="number"
                step="0.01"
                min="0"
                placeholder="Credit"
                class="form-input font-mono text-right"
                :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].credit`] }"
                @focus="line.debit = 0"
              />
              <FormFieldError :error="fieldErrors?.[`lines[${idx}].credit`]" />
            </div>

            <div>
              <input
                v-model="line.memo"
                type="text"
                placeholder="Line memo"
                class="form-input"
                :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].memo`] }"
              />
              <FormFieldError :error="fieldErrors?.[`lines[${idx}].memo`]" />
            </div>

            <button
              type="button"
              class="btn-icon size-8 flex items-center justify-center rounded-xs border border-default bg-default text-muted hover:bg-error-50 hover:text-error-800 hover:border-error-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
              :disabled="lines.length <= 2"
              title="Remove leg"
              @click="removeLine(idx)"
            >
              ✕
            </button>
          </div>
        </div>

        <div
          class="flex items-center justify-between px-4 py-3 rounded-sm border text-[0.8125rem] mt-1"
          :class="
            isFormBalanced
              ? 'bg-success-50 text-success-800 border-success-200'
              : 'bg-error-50 text-error-800 border-error-200'
          "
        >
          <span>
            Total Debits:
            <strong>{{ lineTotalDebits.toFixed(2) }} {{ currency }}</strong>
          </span>
          <span>
            Total Credits:
            <strong>{{ lineTotalCredits.toFixed(2) }} {{ currency }}</strong>
          </span>
          <span class="balance-pill font-bold text-xs uppercase">
            {{ isFormBalanced ? "✓ Balanced" : "⚠️ Unbalanced" }}
          </span>
        </div>
      </div>

      <div class="flex items-center">
        <label class="flex items-center gap-2 text-sm text-toned cursor-pointer">
          <input v-model="postImmediately" type="checkbox" />
          <span>Post immediately to General Ledger</span>
        </label>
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
          :disabled="isLoading || !isFormBalanced || !memo.trim()"
        >
          {{ isLoading ? "Recording..." : "Record Entry" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
