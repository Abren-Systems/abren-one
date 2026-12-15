<script setup lang="ts">
import { ref, computed, watch } from "vue";
import type { CreateRequisitionPayload, PurchaseRequisition } from "@/types/procurement";
import { useCurrencySettings } from "@/composables/useCurrencySettings";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

interface ReqFormLine {
  description: string;
  quantity: number;
  unit: string;
  estimated_unit_price: number;
}

const props = defineProps<{
  show: boolean;
  requisition?: PurchaseRequisition | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "submit", payload: CreateRequisitionPayload): void;
}>();

const title = ref("");
const { baseCurrency } = useCurrencySettings();
const currency = ref(baseCurrency.value);
const notes = ref("");
const lines = ref<ReqFormLine[]>([
  { description: "", quantity: 1, unit: "each", estimated_unit_price: 0 },
]);

function addLine() {
  lines.value.push({ description: "", quantity: 1, unit: "each", estimated_unit_price: 0 });
}

function removeLine(idx: number) {
  if (lines.value.length > 1) {
    lines.value.splice(idx, 1);
  }
}

const estimatedTotal = computed(() => {
  return lines.value.reduce(
    (acc, l) => acc + (Number(l.quantity) || 0) * (Number(l.estimated_unit_price) || 0),
    0
  );
});
const normalizedCurrency = computed(() => currency.value.trim().toUpperCase() || baseCurrency.value);

watch(
  () => [props.show, props.requisition] as const,
  ([isShown, req]) => {
    if (!isShown) return;
    if (req) {
      title.value = req.title || "";
      currency.value = req.currency || baseCurrency.value;
      notes.value = req.notes || "";
      lines.value =
        req.items && req.items.length > 0
          ? req.items.map((item) => ({
              description: item.description,
              quantity: Number(item.quantity),
              unit: item.unit || "each",
              estimated_unit_price: Number(item.estimated_unit_price),
            }))
          : [{ description: "", quantity: 1, unit: "each", estimated_unit_price: 0 }];
    } else {
      title.value = "";
      currency.value = baseCurrency.value;
      notes.value = "";
      lines.value = [{ description: "", quantity: 1, unit: "each", estimated_unit_price: 0 }];
    }
  },
  { immediate: true }
);

function onSubmit() {
  if (!title.value.trim() || lines.value.length === 0) return;
  emit("submit", {
    title: title.value.trim(),
    currency: normalizedCurrency.value,
    notes: notes.value.trim(),
    items: lines.value.map((l) => ({
      description: l.description.trim(),
      quantity: Number(l.quantity),
      unit: l.unit.trim(),
      estimated_unit_price: Number(l.estimated_unit_price),
    })),
  });
}
</script>

<template>
  <ModalDialog
    :show="show"
    :title="requisition ? `Edit ${requisition.requisition_number}` : 'New Requisition'"
    max-width="640px"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <form id="create-req-form" @submit.prevent="onSubmit">
      <div class="form-group">
        <label class="form-label">Requisition Title / Purpose</label>
        <input
          v-model="title"
          type="text"
          required
          placeholder="e.g. Q1 Dormitory Food Supplies"
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.title }"
        />
        <FormFieldError :error="fieldErrors?.title" />
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div class="form-group">
          <label class="form-label">Currency</label>
          <input
            v-model="currency"
            type="text"
            maxlength="3"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.currency }"
          />
          <FormFieldError :error="fieldErrors?.currency" />
        </div>
        <div class="form-group">
          <label class="form-label">Estimated Total</label>
          <div
            class="px-3 py-2 bg-muted border border-default rounded-md text-[0.9375rem] text-primary font-mono font-bold"
          >
            {{ normalizedCurrency }} {{ estimatedTotal.toFixed(2) }}
          </div>
        </div>
      </div>

      <div class="border border-default rounded-md p-4 my-4 bg-muted/60">
        <div class="flex justify-between items-center mb-3">
          <h4 class="m-0 text-[0.9375rem] font-semibold text-highlighted">Line Items</h4>
          <button type="button" class="btn btn-secondary btn-sm py-1 px-2 text-xs" @click="addLine">
            + Add Item
          </button>
        </div>

        <FormFieldError :error="fieldErrors?.items" />

        <div v-for="(line, idx) in lines" :key="idx" class="flex gap-2 mb-2 items-start">
          <div class="flex-2">
            <input
              v-model="line.description"
              type="text"
              required
              placeholder="Item description"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.[`items[${idx}].description`] }"
            />
            <FormFieldError :error="fieldErrors?.[`items[${idx}].description`]" />
          </div>
          <div class="flex-1">
            <input
              v-model.number="line.quantity"
              type="number"
              min="1"
              required
              placeholder="Qty"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.[`items[${idx}].quantity`] }"
            />
            <FormFieldError :error="fieldErrors?.[`items[${idx}].quantity`]" />
          </div>
          <div class="flex-1">
            <input
              v-model="line.unit"
              type="text"
              required
              placeholder="Unit"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.[`items[${idx}].unit`] }"
            />
            <FormFieldError :error="fieldErrors?.[`items[${idx}].unit`]" />
          </div>
          <div class="flex-1">
            <input
              v-model.number="line.estimated_unit_price"
              type="number"
              min="0"
              step="0.01"
              placeholder="Est. Price"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.[`items[${idx}].estimated_unit_price`] }"
            />
            <FormFieldError :error="fieldErrors?.[`items[${idx}].estimated_unit_price`]" />
          </div>
          <button
            v-if="lines.length > 1"
            type="button"
            class="bg-transparent border-0 text-error text-base cursor-pointer px-2 py-1 hover:text-error-700"
            @click="removeLine(idx)"
          >
            ✕
          </button>
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label">Notes & Justification</label>
        <textarea
          v-model="notes"
          rows="2"
          placeholder="Program activity context, justification..."
          class="form-textarea"
          :class="{ 'border-error!': fieldErrors?.notes }"
        ></textarea>
        <FormFieldError :error="fieldErrors?.notes" />
      </div>
    </form>

    <template #footer>
      <button
        type="button"
        class="btn btn-secondary"
        @click="emit('close')"
      >
        Cancel
      </button>
      <button
        type="submit"
        form="create-req-form"
        class="btn btn-primary"
        :disabled="isLoading"
      >
        {{ requisition ? "Save Changes" : "Create Requisition" }}
      </button>
    </template>
  </ModalDialog>
</template>
