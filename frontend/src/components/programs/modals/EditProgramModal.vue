<script setup lang="ts">
import { ref, watch } from "vue";
import type { Program, UpdateProgramPayload } from "@/types/program";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  program: Program | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "save", id: string, payload: UpdateProgramPayload): void;
}>();

const name = ref("");
const description = ref("");
const status = ref<"planning" | "active" | "completed" | "archived">("active");
const startDate = ref("");
const endDate = ref("");

function syncFromProgram(p: Program | null) {
  if (!p) return;
  name.value = p.name || "";
  description.value = p.description || "";
  status.value = (p.status as typeof status.value) || "active";
  startDate.value = p.start_date || "";
  endDate.value = p.end_date || "";
}

watch(
  () => [props.open, props.program] as const,
  ([isOpen, prog]) => {
    if (isOpen && prog) {
      syncFromProgram(prog);
    }
  }
);

function handleSubmit() {
  if (!props.program || !name.value.trim()) return;
  emit("save", props.program.id, {
    name: name.value.trim(),
    description: description.value.trim(),
    status: status.value,
    start_date: startDate.value || null,
    end_date: endDate.value || null,
  });
}
</script>

<template>
  <ModalDialog :show="open" title="Edit Program" :error-message="errorMessage" @close="emit('close')">
    <form v-if="program" @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-row">
        <div class="form-group mb-0 flex-2 min-w-45">
          <label class="form-label" for="edit-prog-name">Program Title *</label>
          <input
            id="edit-prog-name"
            v-model="name"
            type="text"
            required
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.name }"
          />
          <FormFieldError :error="fieldErrors?.name" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-prog-status">Status *</label>
          <select
            id="edit-prog-status"
            v-model="status"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.status }"
            required
          >
            <option value="planning">Planning</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>
          <FormFieldError :error="fieldErrors?.status" />
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="edit-prog-desc">Strategic Scope / Objectives</label>
        <textarea
          id="edit-prog-desc"
          v-model="description"
          rows="3"
          class="form-textarea"
          :class="{ 'border-error!': fieldErrors?.description }"
        ></textarea>
        <FormFieldError :error="fieldErrors?.description" />
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-prog-start">Start Date</label>
          <input
            id="edit-prog-start"
            v-model="startDate"
            type="date"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.start_date }"
          />
          <FormFieldError :error="fieldErrors?.start_date" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-prog-end">End Date</label>
          <input
            id="edit-prog-end"
            v-model="endDate"
            type="date"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.end_date }"
          />
          <FormFieldError :error="fieldErrors?.end_date" />
        </div>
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
          :disabled="isLoading || !name.trim()"
        >
          {{ isLoading ? "Saving..." : "Save Changes" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
