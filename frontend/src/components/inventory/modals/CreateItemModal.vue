<script setup lang="ts">
import { ref, watch } from "vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import type { ItemCategory, ItemDetail, ItemSummary } from "@/types/inventory";

const props = defineProps<{
  show: boolean;
  categories: ItemCategory[];
  item?: (ItemDetail | ItemSummary) | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (
    e: "submit",
    data: {
      category_id: string;
      item_code: string;
      name: string;
      description?: string;
      unit_of_measure: string;
      item_type: string;
      track_batches: boolean;
      track_expiry: boolean;
      reorder_threshold: string;
      default_unit_cost: string;
      is_active?: boolean;
    }
  ): void;
}>();

const form = ref({
  category_id: "",
  item_code: "",
  name: "",
  description: "",
  unit_of_measure: "each",
  item_type: "consumable",
  track_batches: false,
  track_expiry: false,
  reorder_threshold: "0.00",
  default_unit_cost: "0.00",
  is_active: true,
});

watch(
  () => [props.show, props.item] as const,
  ([isShown, item]) => {
    if (!isShown) return;
    if (item) {
      form.value = {
        category_id: item.category_id,
        item_code: item.item_code,
        name: item.name,
        description: "description" in item ? item.description || "" : "",
        unit_of_measure: item.unit_of_measure || "each",
        item_type: item.item_type || "consumable",
        track_batches: Boolean(item.track_batches),
        track_expiry: Boolean(item.track_expiry),
        reorder_threshold: String(item.reorder_threshold ?? "0.00"),
        default_unit_cost: String(item.default_unit_cost ?? "0.00"),
        is_active: Boolean(item.is_active),
      };
    } else {
      form.value = {
        category_id: "",
        item_code: "",
        name: "",
        description: "",
        unit_of_measure: "each",
        item_type: "consumable",
        track_batches: false,
        track_expiry: false,
        reorder_threshold: "0.00",
        default_unit_cost: "0.00",
        is_active: true,
      };
    }
  }
);

function onSubmit() {
  if (!form.value.name.trim() || !form.value.item_code.trim()) return;
  emit("submit", {
    ...form.value,
    reorder_threshold: form.value.reorder_threshold || "0.00",
    default_unit_cost: form.value.default_unit_cost || "0.00",
  });
}
</script>

<template>
  <ModalDialog
    :show="show"
    :title="item ? `Edit Item ${item.item_code}` : 'Create Catalog Item'"
    max-width="640px"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <form id="create-item-form" @submit.prevent="onSubmit">
      <div class="grid grid-cols-2 gap-4">
        <div class="form-group">
          <label class="form-label">Category</label>
          <select
            v-model="form.category_id"
            required
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.category_id }"
          >
            <option value="" disabled>Select category</option>
            <option v-for="c in categories" :key="c.id" :value="c.id">
              {{ c.name }} ({{ c.code }})
            </option>
          </select>
          <FormFieldError :error="fieldErrors?.category_id" />
        </div>
        <div class="form-group">
          <label class="form-label">Item Code</label>
          <input
            v-model="form.item_code"
            type="text"
            required
            :disabled="Boolean(item)"
            placeholder="e.g. MED-KIT-01"
            class="form-input font-mono"
            :class="{ 'border-error!': fieldErrors?.item_code }"
          />
          <FormFieldError :error="fieldErrors?.item_code" />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Item Name</label>
        <input
          v-model="form.name"
          type="text"
          required
          placeholder="e.g. Emergency First Aid Kit"
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.name }"
        />
        <FormFieldError :error="fieldErrors?.name" />
      </div>

      <div class="form-group">
        <label class="form-label">Description</label>
        <textarea
          v-model="form.description"
          rows="2"
          placeholder="Optional specifications..."
          class="form-textarea"
          :class="{ 'border-error!': fieldErrors?.description }"
        ></textarea>
        <FormFieldError :error="fieldErrors?.description" />
      </div>

      <div class="grid grid-cols-3 gap-4">
        <div class="form-group">
          <label class="form-label">Unit of Measure</label>
          <input
            v-model="form.unit_of_measure"
            type="text"
            required
            placeholder="each, kg, box"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.unit_of_measure }"
          />
          <FormFieldError :error="fieldErrors?.unit_of_measure" />
        </div>
        <div class="form-group">
          <label class="form-label">Item Type</label>
          <select
            v-model="form.item_type"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.item_type }"
          >
            <option value="consumable">Consumable</option>
            <option value="durable_asset">Durable Asset</option>
            <option value="medical">Medical</option>
            <option value="relief_aid">Relief Aid</option>
            <option value="office_supplies">Office Supplies</option>
            <option value="other">Other</option>
          </select>
          <FormFieldError :error="fieldErrors?.item_type" />
        </div>
        <div class="form-group">
          <label class="form-label">Reorder Level</label>
          <input
            v-model="form.reorder_threshold"
            type="number"
            step="0.01"
            min="0"
            class="form-input font-mono"
            :class="{ 'border-error!': fieldErrors?.reorder_threshold }"
          />
          <FormFieldError :error="fieldErrors?.reorder_threshold" />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div class="form-group mb-0">
          <label class="form-label">Default Unit Cost (USD)</label>
          <input
            v-model="form.default_unit_cost"
            type="number"
            step="0.01"
            min="0"
            class="form-input font-mono"
            :class="{ 'border-error!': fieldErrors?.default_unit_cost }"
          />
          <FormFieldError :error="fieldErrors?.default_unit_cost" />
        </div>
        <div class="flex flex-col gap-2 justify-center pt-4">
          <label class="inline-flex items-center gap-2 text-sm text-highlighted cursor-pointer">
            <input v-model="form.track_batches" type="checkbox" />
            <span>Track Batches / Lots</span>
          </label>
          <label class="inline-flex items-center gap-2 text-sm text-highlighted cursor-pointer">
            <input v-model="form.track_expiry" type="checkbox" />
            <span>Track Expiration Dates</span>
          </label>
          <label
            v-if="item"
            class="inline-flex items-center gap-2 text-sm text-highlighted cursor-pointer"
          >
            <input v-model="form.is_active" type="checkbox" />
            <span>Active Catalog Item</span>
          </label>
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
        form="create-item-form"
        class="btn btn-primary"
        :disabled="isLoading"
      >
        {{ item ? "Save Changes" : "Create Item" }}
      </button>
    </template>
  </ModalDialog>
</template>
