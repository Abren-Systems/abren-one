<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { procurementApi } from "@/api/modules/procurement";
import { useCurrencySettings } from "@/composables/useCurrencySettings";
import AsyncLookupSelect, { type LookupOption } from "@/components/common/AsyncLookupSelect.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import type {
  PurchaseOrder,
  PurchaseRequisition,
  UpdateDraftPurchaseOrderPayload,
  Vendor,
} from "@/types/procurement";

interface OrderFormLine {
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  requisition_item_id?: string;
}

const props = defineProps<{
  show: boolean;
  vendors: Vendor[];
  requisitions: PurchaseRequisition[];
  order?: PurchaseOrder | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (
    e: "submit",
    payload: UpdateDraftPurchaseOrderPayload & {
      vendor_id: string;
      requisition_id?: string | null;
    }
  ): void;
}>();

const vendorId = ref("");
const requisitionId = ref("");
const { baseCurrency } = useCurrencySettings();
const currency = ref(baseCurrency.value);
const deliveryDate = ref("");
const deliveryAddress = ref("");
const notes = ref("");
const lines = ref<OrderFormLine[]>([
  { description: "", quantity: 1, unit: "each", unit_price: 0 },
]);

function addLine() {
  lines.value.push({ description: "", quantity: 1, unit: "each", unit_price: 0 });
}

function removeLine(idx: number) {
  if (lines.value.length > 1) {
    lines.value.splice(idx, 1);
  }
}

watch(
  () => [props.show, props.order] as const,
  ([isShown, ord]) => {
    if (!isShown) return;
    if (ord) {
      vendorId.value = ord.vendor_id || props.vendors[0]?.id || "";
      requisitionId.value = ord.requisition_id || "";
      currency.value = ord.currency || baseCurrency.value;
      deliveryDate.value = ord.expected_delivery_date || "";
      deliveryAddress.value = ord.delivery_address || "";
      notes.value = ord.notes || "";
      lines.value =
        ord.items && ord.items.length > 0
          ? ord.items.map((item) => ({
              description: item.description,
              quantity: Number(item.quantity),
              unit: item.unit || "each",
              unit_price: Number(item.unit_price),
            }))
          : [{ description: "", quantity: 1, unit: "each", unit_price: 0 }];
    } else {
      vendorId.value = props.vendors[0]?.id || "";
      requisitionId.value = "";
      currency.value = baseCurrency.value;
      deliveryDate.value = "";
      deliveryAddress.value = "";
      notes.value = "";
      lines.value = [{ description: "", quantity: 1, unit: "each", unit_price: 0 }];
    }
  },
  { immediate: true }
);

function onSubmit() {
  if (!vendorId.value || lines.value.length === 0) return;
  emit("submit", {
    vendor_id: vendorId.value,
    ...(props.order ? {} : { requisition_id: requisitionId.value || null }),
    currency: currency.value.trim().toUpperCase() || baseCurrency.value,
    expected_delivery_date: deliveryDate.value || null,
    delivery_address: deliveryAddress.value.trim() || undefined,
    notes: notes.value.trim() || undefined,
    items: lines.value.map((l) => ({
      description: l.description.trim(),
      quantity: Number(l.quantity),
      unit: l.unit.trim(),
      unit_price: Number(l.unit_price),
    })),
  });
}
const vendorOptions = computed<LookupOption[]>(() =>
  props.vendors.map((v) => ({
    value: v.id,
    label: `${v.name} (${v.default_currency})`,
  }))
);

async function searchVendors(search: string): Promise<LookupOption[]> {
  const res = await procurementApi.getVendors({ search, limit: 50 });
  return res.results.map((v) => ({
    value: v.id,
    label: `${v.name} (${v.default_currency})`,
  }));
}

const requisitionOptions = computed<LookupOption[]>(() =>
  props.requisitions
    .filter((r) => r.authorization_status === "approved")
    .map((r) => ({
      value: r.id,
      label: `${r.requisition_number} - ${r.title}`,
    }))
);

async function searchApprovedRequisitions(search: string): Promise<LookupOption[]> {
  const res = await procurementApi.getRequisitions({
    authorization_status: "approved",
    search,
    limit: 50,
  });
  return res.results.map((r) => ({
    value: r.id,
    label: `${r.requisition_number} - ${r.title}`,
  }));
}
</script>

<template>
  <ModalDialog
    :show="show"
    :title="order ? `Edit Draft ${order.order_number}` : 'New Purchase Order'"
    max-width="700px"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <form id="create-po-form" @submit.prevent="onSubmit">
      <div class="form-row">
        <div class="form-group flex-2 min-w-50">
          <label class="form-label">Supplier / Vendor</label>
          <AsyncLookupSelect
            v-model="vendorId"
            :options="vendorOptions"
            :fetch-options="searchVendors"
            placeholder="Select supplier"
            search-placeholder="Search vendors..."
            :invalid="Boolean(fieldErrors?.vendor_id)"
            required
          />
          <FormFieldError :error="fieldErrors?.vendor_id" />
        </div>
        <div v-if="!order" class="form-group flex-1 min-w-45">
          <label class="form-label">Against Requisition (Optional)</label>
          <AsyncLookupSelect
            v-model="requisitionId"
            :options="requisitionOptions"
            :fetch-options="searchApprovedRequisitions"
            placeholder="None (Direct Order)"
            search-placeholder="Search approved requisitions..."
            :allow-empty="true"
            :invalid="Boolean(fieldErrors?.requisition_id)"
          />
          <FormFieldError :error="fieldErrors?.requisition_id" />
        </div>
      </div>

      <div class="border border-default rounded-md p-4 my-4 bg-muted/60">
        <div class="flex justify-between items-center mb-3">
          <h4 class="m-0 text-[0.9375rem] font-semibold text-highlighted">Contracted Line Items</h4>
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
              placeholder="Description"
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
              v-model.number="line.unit_price"
              type="number"
              min="0"
              step="0.01"
              required
              placeholder="Unit Price"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.[`items[${idx}].unit_price`] }"
            />
            <FormFieldError :error="fieldErrors?.[`items[${idx}].unit_price`]" />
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

      <div class="form-row">
        <div class="form-group flex-1 min-w-28">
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
        <div class="form-group flex-1 min-w-45">
          <label class="form-label">Expected Delivery Date</label>
          <input
            v-model="deliveryDate"
            type="date"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.expected_delivery_date }"
          />
          <FormFieldError :error="fieldErrors?.expected_delivery_date" />
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label">Delivery Address</label>
        <input
          v-model="deliveryAddress"
          type="text"
          placeholder="Warehouse / Branch Address"
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.delivery_address }"
        />
        <FormFieldError :error="fieldErrors?.delivery_address" />
      </div>
      <div class="form-group mb-0">
        <label class="form-label">Order Notes</label>
        <textarea
          v-model="notes"
          rows="3"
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
        form="create-po-form"
        class="btn btn-primary"
        :disabled="isLoading"
      >
        {{ order ? "Save Changes" : "Save Draft Order" }}
      </button>
    </template>
  </ModalDialog>
</template>
