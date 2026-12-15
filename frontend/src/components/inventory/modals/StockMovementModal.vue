<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { inventoryApi } from "@/api/modules/inventory";
import AsyncLookupSelect, { type LookupOption } from "@/components/common/AsyncLookupSelect.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import type {
  ItemSummary,
  StockMovementSubmission,
  WarehouseSummary,
} from "@/types/inventory";

export type MovementType =
  | "opening"
  | "donation"
  | "transfer"
  | "issue"
  | "adjust"
  | "write_off";

const props = defineProps<{
  show: boolean;
  type: MovementType;
  warehouses: WarehouseSummary[];
  items: ItemSummary[];
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const itemOptions = computed<LookupOption[]>(() =>
  props.items.map((item) => ({
    value: item.id,
    label: `${item.name} (${item.item_code})`,
  }))
);

async function searchItems(search: string): Promise<LookupOption[]> {
  const res = await inventoryApi.getItems({ search, limit: 50 });
  return res.results.map((item) => ({
    value: item.id,
    label: `${item.name} (${item.item_code})`,
  }));
}

const emit = defineEmits<{
  (e: "close"): void;
  (e: "submit", payload: StockMovementSubmission): void;
}>();

const modalTitle = computed(() => {
  switch (props.type) {
    case "opening":
      return "Record Opening Stock";
    case "donation":
      return "Record In-Kind Donation Receipt";
    case "transfer":
      return "Execute Inter-Warehouse Transfer";
    case "issue":
      return "Issue Supplies from Warehouse";
    case "adjust":
      return "Reconcile Physical Inventory Count";
    case "write_off":
      return "Record Stock Write-Off / Loss";
    default:
      return "Record Stock Movement";
  }
});

const warehouseId = ref("");
const destWarehouseId = ref("");
const transactionDate = ref(new Date().toISOString().split("T")[0]);
const referenceDocument = ref("");
const notes = ref("");

const donorName = ref("");
const recipientName = ref("");
const isProgramIssue = ref(true);
const justification = ref("");
const approvalReference = ref("");

interface MovementLine {
  item_id: string;
  quantity: number;
  unit_cost: number;
  actual_quantity_counted: number;
  reason: string;
  batch_id: string;
}

const lines = ref<MovementLine[]>([
  {
    item_id: "",
    quantity: 1,
    unit_cost: 0,
    actual_quantity_counted: 0,
    reason: "",
    batch_id: "",
  },
]);

function addLine() {
  lines.value.push({
    item_id: "",
    quantity: 1,
    unit_cost: 0,
    actual_quantity_counted: 0,
    reason: "",
    batch_id: "",
  });
}

function removeLine(idx: number) {
  if (lines.value.length > 1) {
    lines.value.splice(idx, 1);
  }
}

watch(
  () => props.show,
  (isShown) => {
    if (isShown) {
      warehouseId.value = props.warehouses[0]?.id || "";
      destWarehouseId.value = props.warehouses[1]?.id || "";
      transactionDate.value = new Date().toISOString().split("T")[0];
      referenceDocument.value = "";
      notes.value = "";
      donorName.value = "";
      recipientName.value = "";
      justification.value = "";
      approvalReference.value = "";
      lines.value = [
        {
          item_id: props.items[0]?.id || "",
          quantity: 1,
          unit_cost: 0,
          actual_quantity_counted: 0,
          reason: "",
          batch_id: "",
        },
      ];
    }
  }
);

function onSubmit() {
  switch (props.type) {
    case "opening":
      emit("submit", {
        endpoint: "receipt-opening",
        data: {
          warehouse_id: warehouseId.value,
          transaction_date: transactionDate.value,
          reference_document: referenceDocument.value,
          notes: notes.value,
          lines: lines.value.map((l) => ({
            item_id: l.item_id,
            quantity: l.quantity,
            unit_cost: l.unit_cost,
            batch_id: l.batch_id || null,
          })),
        },
      });
      break;

    case "donation":
      emit("submit", {
        endpoint: "receipt-donation",
        data: {
          warehouse_id: warehouseId.value,
          donor_name: donorName.value.trim(),
          transaction_date: transactionDate.value,
          reference_document: referenceDocument.value,
          notes: notes.value,
          lines: lines.value.map((l) => ({
            item_id: l.item_id,
            quantity: l.quantity,
            unit_cost: l.unit_cost,
            batch_id: l.batch_id || null,
          })),
        },
      });
      break;

    case "transfer":
      emit("submit", {
        endpoint: "transfer",
        data: {
          source_warehouse_id: warehouseId.value,
          destination_warehouse_id: destWarehouseId.value,
          transaction_date: transactionDate.value,
          reference_document: referenceDocument.value,
          notes: notes.value,
          lines: lines.value.map((l) => ({
            item_id: l.item_id,
            quantity: l.quantity,
            batch_id: l.batch_id || null,
          })),
        },
      });
      break;

    case "issue":
      emit("submit", {
        endpoint: "issue",
        data: {
          warehouse_id: warehouseId.value,
          transaction_date: transactionDate.value,
          is_program_issue: isProgramIssue.value,
          recipient_name: recipientName.value,
          reference_document: referenceDocument.value,
          notes: notes.value,
          lines: lines.value.map((l) => ({
            item_id: l.item_id,
            quantity: l.quantity,
            batch_id: l.batch_id || null,
          })),
        },
      });
      break;

    case "adjust":
      emit("submit", {
        endpoint: "adjust",
        data: {
          warehouse_id: warehouseId.value,
          transaction_date: transactionDate.value,
          justification: justification.value.trim(),
          reference_document: referenceDocument.value,
          lines: lines.value.map((l) => ({
            item_id: l.item_id,
            actual_quantity_counted: l.actual_quantity_counted,
            batch_id: l.batch_id || null,
            reason: l.reason,
          })),
        },
      });
      break;

    case "write_off":
      emit("submit", {
        endpoint: "write-off",
        data: {
          warehouse_id: warehouseId.value,
          transaction_date: transactionDate.value,
          approval_reference: approvalReference.value.trim(),
          justification: justification.value.trim(),
          lines: lines.value.map((l) => ({
            item_id: l.item_id,
            quantity: l.quantity,
            reason: l.reason,
            batch_id: l.batch_id || null,
          })),
        },
      });
      break;
  }
}
</script>

<template>
  <ModalDialog
    :show="show"
    :title="modalTitle"
    max-width="680px"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <form id="movement-form" @submit.prevent="onSubmit">
      <div class="flex gap-4 items-start">
        <div class="form-group flex-1">
          <label class="form-label">
            {{ type === "transfer" ? "Source Warehouse" : "Warehouse" }}
          </label>
          <select
            v-model="warehouseId"
            required
            class="form-select"
            :class="{
              'border-error!':
                type === 'transfer' ? fieldErrors?.source_warehouse_id : fieldErrors?.warehouse_id,
            }"
          >
            <option value="" disabled>Select warehouse</option>
            <option v-for="w in warehouses" :key="w.id" :value="w.id">
              {{ w.name }} ({{ w.code }})
            </option>
          </select>
          <FormFieldError
            :error="type === 'transfer' ? fieldErrors?.source_warehouse_id : fieldErrors?.warehouse_id"
          />
        </div>

        <div v-if="type === 'transfer'" class="form-group flex-1">
          <label class="form-label">Destination Warehouse</label>
          <select
            v-model="destWarehouseId"
            required
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.destination_warehouse_id }"
          >
            <option value="" disabled>Select destination</option>
            <option v-for="w in warehouses" :key="w.id" :value="w.id">
              {{ w.name }} ({{ w.code }})
            </option>
          </select>
          <FormFieldError :error="fieldErrors?.destination_warehouse_id" />
        </div>

        <div class="form-group flex-1">
          <label class="form-label">Date</label>
          <input
            v-model="transactionDate"
            type="date"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.transaction_date }"
          />
          <FormFieldError :error="fieldErrors?.transaction_date" />
        </div>
      </div>

      <div v-if="type === 'donation'" class="form-group">
        <label class="form-label">Donor Name / Agency</label>
        <input
          v-model="donorName"
          type="text"
          required
          placeholder="e.g. UNICEF, USAID, Red Cross"
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.donor_name }"
        />
        <FormFieldError :error="fieldErrors?.donor_name" />
      </div>

      <div v-if="type === 'issue'" class="flex gap-4 items-start">
        <div class="form-group flex-1">
          <label class="form-label">Recipient Name / Community</label>
          <input
            v-model="recipientName"
            type="text"
            required
            placeholder="e.g. Ward 4 Clinic Staff"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.recipient_name }"
          />
          <FormFieldError :error="fieldErrors?.recipient_name" />
        </div>
        <div class="form-group flex-1 pt-7">
          <label class="inline-flex items-center gap-2 text-sm text-highlighted cursor-pointer">
            <input v-model="isProgramIssue" type="checkbox" />
            <span>Program Relief Activity</span>
          </label>
        </div>
      </div>

      <div v-if="type === 'adjust' || type === 'write_off'" class="flex gap-4 items-start">
        <div v-if="type === 'write_off'" class="form-group flex-1">
          <label class="form-label">Approval Reference #</label>
          <input
            v-model="approvalReference"
            type="text"
            required
            placeholder="e.g. BOARD-APPROVAL-2026-09"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.approval_reference }"
          />
          <FormFieldError :error="fieldErrors?.approval_reference" />
        </div>
        <div class="form-group flex-1">
          <label class="form-label">Justification / Reason</label>
          <input
            v-model="justification"
            type="text"
            required
            placeholder="Reason for discrepancy or write-off"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.justification }"
          />
          <FormFieldError :error="fieldErrors?.justification" />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Reference Document / Waybill #</label>
        <input
          v-model="referenceDocument"
          type="text"
          placeholder="Optional tracking reference..."
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.reference_document }"
        />
        <FormFieldError :error="fieldErrors?.reference_document" />
      </div>

      <div class="border border-default rounded-md p-4 mt-4 bg-muted">
        <div class="flex justify-between items-center mb-3">
          <h4 class="m-0 text-[0.9375rem] font-semibold text-highlighted">Items & Quantities</h4>
          <button type="button" class="btn btn-secondary btn-sm py-1 px-2 text-xs" @click="addLine">
            + Add Line
          </button>
        </div>

        <FormFieldError :error="fieldErrors?.lines" />

        <div v-for="(line, idx) in lines" :key="idx" class="flex gap-2 mb-2 items-start">
          <div class="flex-2">
            <AsyncLookupSelect
              v-model="line.item_id"
              :options="itemOptions"
              :fetch-options="searchItems"
              placeholder="Select Item"
              search-placeholder="Search items by code or name..."
              :invalid="Boolean(fieldErrors?.[`lines[${idx}].item_id`])"
              required
            />
            <FormFieldError :error="fieldErrors?.[`lines[${idx}].item_id`]" />
          </div>

          <div v-if="type === 'adjust'" class="flex-1">
            <input
              v-model.number="line.actual_quantity_counted"
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="Counted Qty"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].actual_quantity_counted`] }"
            />
            <FormFieldError :error="fieldErrors?.[`lines[${idx}].actual_quantity_counted`]" />
          </div>
          <div v-else class="flex-1">
            <input
              v-model.number="line.quantity"
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="Quantity"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].quantity`] }"
            />
            <FormFieldError :error="fieldErrors?.[`lines[${idx}].quantity`]" />
          </div>

          <div v-if="type === 'opening' || type === 'donation'" class="flex-1">
            <input
              v-model.number="line.unit_cost"
              type="number"
              step="0.01"
              min="0"
              placeholder="Unit Cost ($)"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].unit_cost`] }"
            />
            <FormFieldError :error="fieldErrors?.[`lines[${idx}].unit_cost`]" />
          </div>

          <div v-if="type === 'adjust' || type === 'write_off'" class="flex-1">
            <input
              v-model="line.reason"
              type="text"
              placeholder="Discrepancy reason"
              class="form-input"
              :class="{ 'border-error!': fieldErrors?.[`lines[${idx}].reason`] }"
            />
            <FormFieldError :error="fieldErrors?.[`lines[${idx}].reason`]" />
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
        form="movement-form"
        class="btn btn-primary"
        :disabled="isLoading"
      >
        Post to Ledger
      </button>
    </template>
  </ModalDialog>
</template>
