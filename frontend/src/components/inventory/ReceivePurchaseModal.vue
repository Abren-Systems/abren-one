<script setup lang="ts">
import { ref } from "vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import type { ItemSummary, PendingGRN, WarehouseSummary } from "@/types/inventory";

interface ReceiveLineForm {
  po_item_id: string;
  item_id: string;
  description: string;
  quantity_accepted: string;
  quantity_remaining: string;
  quantity: string;
  unit_cost: string;
  batch_number: string;
  expiry_date: string;
}

const props = defineProps<{
  show: boolean;
  pendingGrns: PendingGRN[];
  warehouses: WarehouseSummary[];
  items: ItemSummary[];
  isLoading: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (
    e: "submit",
    payload: {
      goods_receipt_id: string;
      warehouse_id: string;
      transaction_date: string;
      reference_document: string;
      notes: string;
      lines: {
        po_item_id: string;
        item_id: string;
        quantity: string;
        unit_cost: string;
        batch_number?: string;
        expiry_date?: string;
      }[];
    }
  ): void;
}>();

const selectedGrn = ref<PendingGRN | null>(null);
const form = ref({
  goods_receipt_id: "",
  warehouse_id: "",
  transaction_date: new Date().toISOString().split("T")[0],
  reference_document: "",
  notes: "",
  lines: [] as ReceiveLineForm[],
});

function onSelectPendingGrn(grnId: string): void {
  form.value.goods_receipt_id = grnId;
  selectedGrn.value = props.pendingGrns.find((g) => g.grn_id === grnId) || null;

  if (selectedGrn.value) {
    form.value.reference_document = selectedGrn.value.receipt_number;
    form.value.lines = selectedGrn.value.items
      .filter((it) => Number(it.quantity_remaining) > 0)
      .map((it) => {
        const matchingCatalogItem = props.items.find(
          (catalog) =>
            catalog.name.toLowerCase() === it.description.toLowerCase() ||
            it.description.toLowerCase().includes(catalog.name.toLowerCase())
        );
        return {
          po_item_id: it.po_item_id,
          item_id: matchingCatalogItem ? matchingCatalogItem.id : "",
          description: it.description,
          quantity_accepted: it.quantity_accepted,
          quantity_remaining: it.quantity_remaining,
          quantity: it.quantity_remaining,
          unit_cost: it.unit_price,
          batch_number: "",
          expiry_date: "",
        };
      });
  } else {
    form.value.lines = [];
  }
}

function onSubmit(): void {
  emit("submit", {
    goods_receipt_id: form.value.goods_receipt_id,
    warehouse_id: form.value.warehouse_id,
    transaction_date: form.value.transaction_date,
    reference_document: form.value.reference_document,
    notes: form.value.notes,
    lines: form.value.lines.map((l) => ({
      po_item_id: l.po_item_id,
      item_id: l.item_id,
      quantity: l.quantity,
      unit_cost: l.unit_cost,
      batch_number: l.batch_number || undefined,
      expiry_date: l.expiry_date || undefined,
    })),
  });
}
</script>

<template>
  <ModalDialog
    :show="show"
    title="Receive Purchased Stock"
    max-width="760px"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <p class="text-muted text-sm mt-0 mb-4">
      Receive inspected items from a Goods Receipt Note into warehouse stock balances.
    </p>

    <form id="receive-purchase-form" @submit.prevent="onSubmit">
        <div class="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3 mb-3">
          <div class="form-group mb-0">
            <label class="form-label">Select Pending Goods Receipt *</label>
            <select
              class="form-select"
              :class="{ 'border-error!': fieldErrors?.goods_receipt_id }"
              :value="form.goods_receipt_id"
              required
              @change="onSelectPendingGrn(($event.target as HTMLSelectElement).value)"
            >
              <option value="">-- Choose Inspected GRN --</option>
              <option v-for="g in pendingGrns" :key="g.grn_id" :value="g.grn_id">
                {{ g.receipt_number }} — PO: {{ g.purchase_order_number }} ({{ g.vendor_name }})
              </option>
            </select>
            <FormFieldError :error="fieldErrors?.goods_receipt_id" />
          </div>
          <div class="form-group mb-0">
            <label class="form-label">Destination Warehouse *</label>
            <select
              v-model="form.warehouse_id"
              required
              class="form-select"
              :class="{ 'border-error!': fieldErrors?.warehouse_id }"
            >
              <option value="">Select Warehouse</option>
              <option v-for="w in warehouses" :key="w.id" :value="w.id">
                {{ w.name }} ({{ w.code }})
              </option>
            </select>
            <FormFieldError :error="fieldErrors?.warehouse_id" />
          </div>
        </div>

        <div class="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3 mb-3">
          <div class="form-group mb-0">
            <label class="form-label">Transaction Date *</label>
            <input
              v-model="form.transaction_date"
              type="date"
              required
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.transaction_date }"
            />
            <FormFieldError :error="fieldErrors?.transaction_date" />
          </div>
          <div class="form-group mb-0">
            <label class="form-label">Reference Document</label>
            <input
              v-model="form.reference_document"
              type="text"
              placeholder="e.g. GRN-001 or Delivery Note"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.reference_document }"
            />
            <FormFieldError :error="fieldErrors?.reference_document" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Notes / Inspection Remarks</label>
          <input
            v-model="form.notes"
            type="text"
            placeholder="Optional receiving notes..."
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.notes }"
          />
          <FormFieldError :error="fieldErrors?.notes" />
        </div>

        <div v-if="selectedGrn" class="mt-4 border-t border-default pt-4">
          <h4 class="m-0 mb-3 text-[0.9375rem] font-semibold text-highlighted">
            Accepted Items to Receive
          </h4>
          <FormFieldError :error="fieldErrors?.lines" />
          <div v-if="form.lines.length === 0" class="text-center text-muted text-sm p-4">
            No accepted lines remaining to receive for this receipt.
          </div>

          <div
            v-for="(line, idx) in form.lines"
            :key="line.po_item_id"
            class="border-b border-default py-3 mb-3"
          >
            <div class="font-semibold mb-2 flex justify-between text-highlighted">
              <span>Line {{ idx + 1 }}: {{ line.description }}</span>
              <span class="text-[0.8125rem] text-muted font-normal">
                Accepted: {{ line.quantity_accepted }} | Remaining: <strong>{{ line.quantity_remaining }}</strong>
              </span>
            </div>

            <div class="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3 mb-3">
              <div class="form-group mb-0">
                <label class="form-label">Map to Catalog Item *</label>
                <select
                  v-model="line.item_id"
                  required
                  class="form-select"
                  :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].item_id`] }"
                >
                  <option value="">-- Select Item --</option>
                  <option v-for="it in items" :key="it.id" :value="it.id">
                    {{ it.name }} ({{ it.item_code }})
                  </option>
                </select>
                <FormFieldError :error="fieldErrors?.[`lines[${idx}].item_id`]" />
              </div>
              <div class="form-group mb-0">
                <label class="form-label">Quantity to Receive *</label>
                <input
                  v-model="line.quantity"
                  type="number"
                  step="0.01"
                  min="0.01"
                  :max="line.quantity_remaining"
                  required
                  class="form-input"
                  :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].quantity`] }"
                />
                <FormFieldError :error="fieldErrors?.[`lines[${idx}].quantity`]" />
              </div>
              <div class="form-group mb-0">
                <label class="form-label">Unit Cost</label>
                <input
                  v-model="line.unit_cost"
                  type="number"
                  step="0.01"
                  class="form-input"
                  :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].unit_cost`] }"
                />
                <FormFieldError :error="fieldErrors?.[`lines[${idx}].unit_cost`]" />
              </div>
            </div>

            <div class="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
              <div class="form-group mb-0">
                <label class="form-label">Batch / Lot # (if applicable)</label>
                <input
                  v-model="line.batch_number"
                  type="text"
                  placeholder="e.g. LOT-2026-A"
                  class="form-input"
                  :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].batch_number`] }"
                />
                <FormFieldError :error="fieldErrors?.[`lines[${idx}].batch_number`]" />
              </div>
              <div class="form-group mb-0">
                <label class="form-label">Expiry Date (if applicable)</label>
                <input
                  v-model="line.expiry_date"
                  type="date"
                  class="form-input"
                  :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].expiry_date`] }"
                />
                <FormFieldError :error="fieldErrors?.[`lines[${idx}].expiry_date`]" />
              </div>
            </div>
          </div>
        </div>
        <div
          v-else
          class="p-6 border border-dashed border-default rounded-md mb-2 text-center text-muted text-sm"
        >
          Please select an inspected Goods Receipt Note above to view and map its line items.
        </div>
    </form>

    <template #footer>
      <button type="button" class="btn btn-secondary" @click="emit('close')">
        Cancel
      </button>
      <button
        type="submit"
        form="receive-purchase-form"
        class="btn btn-primary"
        :disabled="isLoading || !selectedGrn || form.lines.length === 0"
      >
        Post Stock Receipt
      </button>
    </template>
  </ModalDialog>
</template>
