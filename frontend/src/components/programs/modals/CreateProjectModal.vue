<script setup lang="ts">
import { ref, watch } from "vue";
import type { CreateProjectPayload, Program } from "@/types/program";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  programs: Program[];
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "create", payload: CreateProjectPayload): void;
}>();

const programId = ref("");
const name = ref("");
const description = ref("");
const currency = ref("USD");

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      programId.value = props.programs[0]?.id || "";
      name.value = "";
      description.value = "";
      currency.value = "USD";
    }
  }
);

function handleSubmit() {
  if (!programId.value || !name.value.trim()) return;

  emit("create", {
    program_id: programId.value,
    name: name.value.trim(),
    description: description.value.trim() || undefined,
    budget_currency: currency.value,
  });
}
</script>

<template>
  <ModalDialog :show="open" title="New Project" :error-message="errorMessage" @close="emit('close')">
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-group mb-0">
        <label class="form-label" for="prj-prog">Program *</label>
        <select
          id="prj-prog"
          v-model="programId"
          class="form-select"
          :class="{ 'border-error!': fieldErrors?.program_id }"
          required
        >
          <option value="" disabled>Select Program</option>
          <option v-for="p in programs" :key="p.id" :value="p.id">
            {{ p.name }}
          </option>
        </select>
        <FormFieldError :error="fieldErrors?.program_id" />
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-2 min-w-50">
          <label class="form-label" for="prj-name">Project Name *</label>
          <input
            id="prj-name"
            v-model="name"
            type="text"
            placeholder="e.g. Clean Water Tanker Distribution 2026"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.name }"
          />
          <FormFieldError :error="fieldErrors?.name" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-30">
          <label class="form-label" for="prj-curr">Budget Currency</label>
          <select
            id="prj-curr"
            v-model="currency"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.budget_currency }"
          >
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
            <option value="ETB">ETB</option>
          </select>
          <FormFieldError :error="fieldErrors?.budget_currency" />
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="prj-desc">Project Description (Optional)</label>
        <textarea
          id="prj-desc"
          v-model="description"
          rows="2"
          placeholder="Scope, operational location, target beneficiary count..."
          class="form-textarea"
          :class="{ 'border-error!': fieldErrors?.description }"
        ></textarea>
        <FormFieldError :error="fieldErrors?.description" />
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
          :disabled="isLoading || !programId || !name.trim()"
        >
          {{ isLoading ? "Creating..." : "Create Project" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
