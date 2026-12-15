<script setup lang="ts">
import { ref, watch } from "vue";
import type { CreateProjectActivityPayload, Project } from "@/types/program";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  projects: Project[];
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "create", payload: CreateProjectActivityPayload): void;
}>();

const projectId = ref("");
const name = ref("");
const dueDate = ref("");

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      projectId.value = props.projects[0]?.id || "";
      name.value = "";
      dueDate.value = "";
    }
  }
);

function handleSubmit() {
  if (!projectId.value || !name.value.trim()) return;

  emit("create", {
    project_id: projectId.value,
    name: name.value.trim(),
    due_date: dueDate.value || null,
  });
}
</script>

<template>
  <ModalDialog :show="open" title="New Activity" :error-message="errorMessage" @close="emit('close')">
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-group mb-0">
        <label class="form-label" for="act-prj">Parent Project *</label>
        <select
          id="act-prj"
          v-model="projectId"
          class="form-select"
          :class="{ 'border-error!': fieldErrors?.project_id }"
          required
        >
          <option value="" disabled>Select Project</option>
          <option v-for="prj in projects" :key="prj.id" :value="prj.id">
            {{ prj.name }}
          </option>
        </select>
        <FormFieldError :error="fieldErrors?.project_id" />
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="act-name">Activity Name *</label>
        <input
          id="act-name"
          v-model="name"
          type="text"
          placeholder="e.g. Borehole Pump Maintenance Check"
          required
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.name }"
        />
        <FormFieldError :error="fieldErrors?.name" />
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="act-due">Due Date (Optional)</label>
        <input
          id="act-due"
          v-model="dueDate"
          type="date"
          class="form-input"
          :class="{ 'border-error!': fieldErrors?.due_date }"
        />
        <FormFieldError :error="fieldErrors?.due_date" />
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
          :disabled="isLoading || !projectId || !name.trim()"
        >
          {{ isLoading ? "Adding..." : "Add Activity" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
