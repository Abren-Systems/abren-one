<script setup lang="ts">
import { ref, watch } from "vue";
import type { Project, UpdateProjectPayload } from "@/types/program";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  project: Project | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "save", id: string, payload: UpdateProjectPayload): void;
}>();

const name = ref("");
const description = ref("");
const status = ref<"planning" | "in_progress" | "completed" | "on_hold">("planning");
const budgetCurrency = ref("USD");

function syncFromProject(prj: Project | null) {
  if (!prj) return;
  name.value = prj.name || "";
  description.value = prj.description || "";
  status.value = (prj.status as typeof status.value) || "planning";
  budgetCurrency.value = prj.budget_currency || "USD";
}

watch(
  () => [props.open, props.project] as const,
  ([isOpen, prj]) => {
    if (isOpen && prj) {
      syncFromProject(prj);
    }
  }
);

function handleSubmit() {
  if (!props.project || !name.value.trim()) return;
  emit("save", props.project.id, {
    name: name.value.trim(),
    description: description.value.trim(),
    status: status.value,
    budget_currency: budgetCurrency.value.trim().toUpperCase() || "USD",
  });
}
</script>

<template>
  <ModalDialog :show="open" title="Edit Project" :error-message="errorMessage" @close="emit('close')">
    <form v-if="project" @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-group mb-0">
        <label class="form-label" for="edit-proj-name">Project Name *</label>
        <input
          id="edit-proj-name"
          v-model="name"
          type="text"
          required
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.name }"
        />
        <FormFieldError :error="fieldErrors?.name" />
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-proj-status">Status *</label>
          <select
            id="edit-proj-status"
            v-model="status"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.status }"
            required
          >
            <option value="planning">Planning</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="on_hold">On Hold</option>
          </select>
          <FormFieldError :error="fieldErrors?.status" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-proj-currency">Budget Currency *</label>
          <input
            id="edit-proj-currency"
            v-model="budgetCurrency"
            type="text"
            maxlength="3"
            required
            class="form-input uppercase"
            :class="{ 'border-error!': fieldErrors?.budget_currency }"
          />
          <FormFieldError :error="fieldErrors?.budget_currency" />
        </div>
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="edit-proj-desc">Description</label>
        <textarea
          id="edit-proj-desc"
          v-model="description"
          rows="3"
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
          :disabled="isLoading || !name.trim()"
        >
          {{ isLoading ? "Saving..." : "Save Changes" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
