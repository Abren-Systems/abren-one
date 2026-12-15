<script setup lang="ts">
import { ref, watch } from "vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import type { PurchaseOrder } from "@/types/procurement";

const props = defineProps<{
  show: boolean;
  order: PurchaseOrder | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (
    e: "submit",
    payload: {
      purchase_order_id: string;
      received_date: string;
      receipt_type: "goods" | "services";
      inspection_notes: string;
      items: Array<{
        po_item_id: string;
        quantity_received: number;
      }>;
    }
  ): void;
}>();

const receiptDate = ref(new Date().toISOString().split("T")[0]);
const receiptType = ref<"goods" | "services">("goods");
const inspectionNotes = ref("");

interface ReceiptLine {
  po_item_id: string;
  description: string;
  quantity_received: number;
}

const lines = ref<ReceiptLine[]>([]);

watch(
  [() => props.show, () => props.order] as const,
  ([isShown, order]) => {
    if (isShown && order) {
      receiptDate.value = new Date().toISOString().split("T")[0];
      receiptType.value = "goods";
      inspectionNotes.value = "";
      lines.value = (order.items || []).map((it) => ({
        po_item_id: it.id,
        description: it.description,
        quantity_received: Number(it.quantity_outstanding || it.quantity),
      }));
    }
  },
  { immediate: true }
);

function onSubmit() {
  if (!props.order || lines.value.length === 0) return;
  emit("submit", {
    purchase_order_id: props.order.id,
    received_date: receiptDate.value,
    receipt_type: receiptType.value,
    inspection_notes: inspectionNotes.value.trim(),
    items: lines.value.map((l) => ({
      po_item_id: l.po_item_id,
      quantity_received: Number(l.quantity_received),
    })),
  });
}
</script>

<template>
  <ModalDialog
    :show="show"
    title="Record Delivery Receipt (GRN)"
    max-width="640px"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <form id="record-grn-form" @submit.prevent="onSubmit">
      <div class="grid grid-cols-2 gap-4">
        <div class="form-group">
          <label class="form-label">Received Date</label>
          <input
            v-model="receiptDate"
            type="date"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.received_date }"
          />
          <FormFieldError :error="fieldErrors?.received_date" />
        </div>
        <div class="form-group">
          <label class="form-label">Receipt Type</label>
          <select
            v-model="receiptType"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.receipt_type }"
          >
            <option value="goods">Physical Goods</option>
            <option value="services">Service Completion</option>
          </select>
          <FormFieldError :error="fieldErrors?.receipt_type" />
        </div>
      </div>

      <div class="border border-default rounded-md p-4 my-4 bg-muted/60">
        <h4 class="m-0 mb-3 text-[0.9375rem] font-semibold text-highlighted">Received Quantities</h4>
        <FormFieldError :error="fieldErrors?.items" />
        <div
          v-for="(line, idx) in lines"
          :key="idx"
          class="flex justify-between items-start gap-4 mb-2"
        >
          <div class="flex-2 text-sm text-highlighted pt-2">{{ line.description }}</div>
          <div class="flex-1 max-w-35">
            <input
              v-model.number="line.quantity_received"
              type="number"
              min="0"
              required
              placeholder="Count received"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.[`items[${idx}].quantity_received`] }"
            />
            <FormFieldError :error="fieldErrors?.[`items[${idx}].quantity_received`]" />
          </div>
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label">Delivery / Waybill Notes</label>
        <textarea
          v-model="inspectionNotes"
          rows="2"
          placeholder="Carrier details, condition on arrival..."
          class="form-textarea"
          :class="{ 'border-error!': fieldErrors?.inspection_notes }"
        ></textarea>
        <FormFieldError :error="fieldErrors?.inspection_notes" />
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
        form="record-grn-form"
        class="btn btn-primary"
        :disabled="isLoading"
      >
        Save Goods Receipt
      </button>
    </template>
  </ModalDialog>
</template>
