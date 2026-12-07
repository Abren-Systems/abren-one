<script setup lang="ts">
import { ref, watch } from "vue";
import type { CreateProgramPayload } from "@/types/program";
import ModalDialog from "@/components/common/ModalDialog.vue";

const props = defineProps<{
  open: boolean;
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "create", payload: CreateProgramPayload): void;
}>();

const name = ref("");
const description = ref("");
const startDate = ref("");
const endDate = ref("");

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      name.value = "";
      description.value = "";
      startDate.value = "";
      endDate.value = "";
    }
  }
);

function handleSubmit() {
  if (!name.value.trim()) return;

  emit("create", {
    name: name.value.trim(),
    description: description.value.trim() || undefined,
    start_date: startDate.value || null,
    end_date: endDate.value || null,
  });
}
</script>

<template>
  <ModalDialog :show="open" title="Create Strategic Program" @close="emit('close')">
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-group mb-0">
        <label class="form-label" for="prog-name">Program Title *</label>
        <input
          id="prog-name"
          v-model="name"
          type="text"
          placeholder="e.g. Health, Nutrition & WASH Response"
          required
          class="form-input"
        />
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="prog-desc">Strategic Scope / Objectives</label>
        <textarea
          id="prog-desc"
          v-model="description"
          rows="3"
          placeholder="Multi-year humanitarian strategic objectives and target community impact..."
          class="form-textarea"
        ></textarea>
      </div>

      <div class="form-row">
        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="prog-start">Start Date (Optional)</label>
          <input
            id="prog-start"
            v-model="startDate"
            type="date"
            class="form-input"
          />
        </div>

        <div class="form-group mb-0 flex-1 min-w-35">
          <label class="form-label" for="prog-end">End Date (Optional)</label>
          <input
            id="prog-end"
            v-model="endDate"
            type="date"
            class="form-input"
          />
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
          {{ isLoading ? "Creating..." : "Create Program" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
