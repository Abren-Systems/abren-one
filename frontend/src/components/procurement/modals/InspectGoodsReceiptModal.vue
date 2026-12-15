<script setup lang="ts">
import { ref, watch } from "vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import type { GoodsReceiptNote } from "@/types/procurement";

interface InspectionLine {
  grn_item_id: string;
  description: string;
  quantity_received: number;
  quantity_accepted: number;
  quantity_rejected: number;
  rejection_reason: string;
}

const props = defineProps<{
  show: boolean;
  grn: GoodsReceiptNote | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (
    e: "submit",
    payload: {
      grnId: string;
      inspections: Array<{
        grn_item_id: string;
        quantity_accepted: number;
        quantity_rejected: number;
        rejection_reason?: string;
      }>;
    }
  ): void;
}>();

const lines = ref<InspectionLine[]>([]);

watch(
  [() => props.show, () => props.grn] as const,
  ([isShown, grn]) => {
    if (isShown && grn) {
      lines.value = (grn.items || []).map((item) => ({
        grn_item_id: item.id,
        description: item.description || "PO Line Item",
        quantity_received: Number(item.quantity_received),
        quantity_accepted: Number(item.quantity_received),
        quantity_rejected: 0,
        rejection_reason: "",
      }));
    }
  },
  { immediate: true }
);

function onSubmit() {
  if (!props.grn || lines.value.length === 0) return;
  emit("submit", {
    grnId: props.grn.id,
    inspections: lines.value.map((l) => ({
      grn_item_id: l.grn_item_id,
      quantity_accepted: Number(l.quantity_accepted),
      quantity_rejected: Number(l.quantity_rejected),
      rejection_reason: l.rejection_reason.trim() || undefined,
    })),
  });
}
</script>

<template>
  <ModalDialog
    :show="show"
    :title="`Inspection & Reconciliation — ${grn?.receipt_number || ''}`"
    max-width="740px"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <form id="inspect-grn-form" @submit.prevent="onSubmit">
      <p class="text-sm text-muted mb-4">
        Accepted + Rejected quantities must exactly equal the received physical count.
      </p>

      <FormFieldError :error="fieldErrors?.inspections" />

      <div class="overflow-x-auto border border-default rounded-md">
        <table class="data-table">
          <thead>
            <tr>
              <th>Item</th>
              <th class="num-col">Received</th>
              <th class="num-col">Accepted</th>
              <th class="num-col">Rejected</th>
              <th>Rejection Reason</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, idx) in lines" :key="idx">
              <td>{{ line.description }}</td>
              <td class="num-col font-mono font-bold">
                {{ line.quantity_received }}
              </td>
              <td class="text-right">
                <input
                  v-model.number="line.quantity_accepted"
                  type="number"
                  min="0"
                  :max="line.quantity_received"
                  required
                  class="form-input max-w-20 text-right"
                  :class="{ 'border-error!': fieldErrors?.[`inspections[${idx}].quantity_accepted`] }"
                />
                <FormFieldError :error="fieldErrors?.[`inspections[${idx}].quantity_accepted`]" />
              </td>
              <td class="text-right">
                <input
                  v-model.number="line.quantity_rejected"
                  type="number"
                  min="0"
                  :max="line.quantity_received"
                  required
                  class="form-input max-w-20 text-right"
                  :class="{ 'border-error!': fieldErrors?.[`inspections[${idx}].quantity_rejected`] }"
                />
                <FormFieldError :error="fieldErrors?.[`inspections[${idx}].quantity_rejected`]" />
              </td>
              <td>
                <input
                  v-model="line.rejection_reason"
                  type="text"
                  placeholder="Required if rejected"
                  class="form-input"
                  :class="{ 'border-error!': fieldErrors?.[`inspections[${idx}].rejection_reason`] }"
                  :required="line.quantity_rejected > 0"
                />
                <FormFieldError :error="fieldErrors?.[`inspections[${idx}].rejection_reason`]" />
              </td>
            </tr>
          </tbody>
        </table>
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
        form="inspect-grn-form"
        class="btn btn-primary"
        :disabled="isLoading"
      >
        Finalize Inspection
      </button>
    </template>
  </ModalDialog>
</template>
