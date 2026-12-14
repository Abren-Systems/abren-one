<script setup lang="ts">
import { ref, watch } from "vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import type { WarehouseDetail, WarehouseSummary } from "@/types/inventory";

const props = defineProps<{
  show: boolean;
  warehouse?: (WarehouseDetail | WarehouseSummary) | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (
    e: "submit",
    data: {
      name: string;
      code: string;
      warehouse_type: string;
      address?: string;
      is_active?: boolean;
    }
  ): void;
}>();

const form = ref({
  name: "",
  code: "",
  warehouse_type: "regional_depot",
  address: "",
  is_active: true,
});

watch(
  () => [props.show, props.warehouse] as const,
  ([isShown, wh]) => {
    if (!isShown) return;
    if (wh) {
      form.value = {
        name: wh.name || "",
        code: wh.code || "",
        warehouse_type: wh.warehouse_type || "regional_depot",
        address: "address" in wh ? wh.address || "" : "",
        is_active: Boolean(wh.is_active),
      };
    } else {
      form.value = {
        name: "",
        code: "",
        warehouse_type: "regional_depot",
        address: "",
        is_active: true,
      };
    }
  }
);

function onSubmit() {
  if (!form.value.name.trim() || !form.value.code.trim()) return;
  emit("submit", {
    name: form.value.name.trim(),
    code: form.value.code.trim().toUpperCase(),
    warehouse_type: form.value.warehouse_type,
    address: form.value.address.trim(),
    ...(props.warehouse ? { is_active: form.value.is_active } : {}),
  });
}
</script>

<template>
  <ModalDialog
    :show="show"
    :title="warehouse ? `Edit Warehouse ${warehouse.code}` : 'Create Storage Facility / Warehouse'"
    max-width="500px"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <form id="create-warehouse-form" @submit.prevent="onSubmit">
      <div class="form-group">
        <label class="form-label">Warehouse Name</label>
        <input
          v-model="form.name"
          type="text"
          required
          placeholder="e.g. Central Supply Hub"
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.name }"
        />
        <FormFieldError :error="fieldErrors?.name" />
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div class="form-group">
          <label class="form-label">Code</label>
          <input
            v-model="form.code"
            type="text"
            required
            :disabled="Boolean(warehouse)"
            placeholder="e.g. WH-CENTRAL"
            class="form-input font-mono"
            :class="{ 'border-error!': fieldErrors?.code }"
          />
          <FormFieldError :error="fieldErrors?.code" />
        </div>
        <div class="form-group">
          <label class="form-label">Type</label>
          <select
            v-model="form.warehouse_type"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.warehouse_type }"
          >
            <option value="central_warehouse">Central Warehouse</option>
            <option value="regional_depot">Regional Depot</option>
            <option value="field_post">Field Post</option>
            <option value="transit_hub">Transit Hub</option>
          </select>
          <FormFieldError :error="fieldErrors?.warehouse_type" />
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label">Address / Location</label>
        <textarea
          v-model="form.address"
          rows="2"
          placeholder="Physical address or GPS coordinates..."
          class="form-textarea"
          :class="{ 'border-error!': fieldErrors?.address }"
        ></textarea>
        <FormFieldError :error="fieldErrors?.address" />
      </div>

      <label
        v-if="warehouse"
        class="inline-flex items-center gap-2 text-sm text-highlighted cursor-pointer mt-3"
      >
        <input v-model="form.is_active" type="checkbox" />
        <span>Active Warehouse</span>
      </label>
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
        form="create-warehouse-form"
        class="btn btn-primary"
        :disabled="isLoading"
      >
        {{ warehouse ? "Save Changes" : "Create Warehouse" }}
      </button>
    </template>
  </ModalDialog>
</template>
