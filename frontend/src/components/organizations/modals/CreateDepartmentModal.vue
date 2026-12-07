<script setup lang="ts">
import { ref, watch } from "vue";
import type { CreateDepartmentPayload } from "@/api/modules/organizations";
import FormFieldError from "@/components/common/FormFieldError.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";

const props = defineProps<{
  open: boolean;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "create", payload: CreateDepartmentPayload): void;
}>();

const name = ref("");
const code = ref("");

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      name.value = "";
      code.value = "";
    }
  }
);

function handleSubmit() {
  if (!name.value.trim() || !code.value.trim()) return;

  emit("create", {
    name: name.value.trim(),
    code: code.value.trim().toUpperCase(),
  });
}
</script>

<template>
  <ModalDialog :show="open" title="New Department" :error-message="errorMessage" @close="emit('close')">
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-group mb-0">
        <label class="form-label" for="dept-name">Department Name *</label>
        <input
          id="dept-name"
          v-model="name"
          type="text"
          placeholder="e.g. Logistics & Supply Chain"
          required
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.name }"
        />
        <FormFieldError :error="fieldErrors?.name" />
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="dept-code">Department Code *</label>
        <input
          id="dept-code"
          v-model="code"
          type="text"
          placeholder="e.g. LOG"
          required
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.code }"
        />
        <FormFieldError :error="fieldErrors?.code" />
        <span class="field-hint">Short uppercase identifier (e.g. FIN, HR, OPS, LOG)</span>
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
          :disabled="isLoading || !name.trim() || !code.trim()"
        >
          {{ isLoading ? "Adding..." : "Add Department" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
