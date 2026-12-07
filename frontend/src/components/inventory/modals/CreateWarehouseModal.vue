<script setup lang="ts">
import { ref } from "vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

defineProps<{
  show: boolean;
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
    }
  ): void;
}>();

const form = ref({
  name: "",
  code: "",
  warehouse_type: "regional_depot",
  address: "",
});

function onSubmit() {
  if (!form.value.name.trim() || !form.value.code.trim()) return;
  emit("submit", {
    name: form.value.name.trim(),
    code: form.value.code.trim().toUpperCase(),
    warehouse_type: form.value.warehouse_type,
    address: form.value.address.trim(),
  });
}
</script>

<template>
  <ModalDialog
    :show="show"
    title="Create Storage Facility / Warehouse"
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
        Create Warehouse
      </button>
    </template>
  </ModalDialog>
</template>
