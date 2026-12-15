<script setup lang="ts">
import { ref, watch } from "vue";
import type { ProjectActivity, UpdateProjectActivityPayload } from "@/types/program";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  activity: ProjectActivity | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "save", id: string, payload: UpdateProjectActivityPayload): void;
}>();

const name = ref("");
const status = ref<"pending" | "in_progress" | "completed" | "blocked">("pending");
const dueDate = ref("");

function syncFromActivity(act: ProjectActivity | null) {
  if (!act) return;
  name.value = act.name || "";
  status.value = (act.status as typeof status.value) || "pending";
  dueDate.value = act.due_date || "";
}

watch(
  () => [props.open, props.activity] as const,
  ([isOpen, act]) => {
    if (isOpen && act) {
      syncFromActivity(act);
    }
  }
);

function handleSubmit() {
  if (!props.activity || !name.value.trim()) return;
  emit("save", props.activity.id, {
    name: name.value.trim(),
    status: status.value,
    due_date: dueDate.value || null,
  });
}
</script>

<template>
  <ModalDialog :show="open" title="Edit Activity" :error-message="errorMessage" @close="emit('close')">
    <form v-if="activity" @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-group mb-0">
        <label class="form-label" for="edit-act-name">Activity Title *</label>
        <input
          id="edit-act-name"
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
          <label class="form-label" for="edit-act-status">Status *</label>
          <select
            id="edit-act-status"
            v-model="status"
            class="form-select"
            :class="{ 'border-error!': fieldErrors?.status }"
            required
          >
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="blocked">Blocked</option>
          </select>
          <FormFieldError :error="fieldErrors?.status" />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="edit-act-due">Due Date</label>
          <input
            id="edit-act-due"
            v-model="dueDate"
            type="date"
            class="form-input"
            :class="{ 'border-error!': fieldErrors?.due_date }"
          />
          <FormFieldError :error="fieldErrors?.due_date" />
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
