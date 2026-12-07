<script setup lang="ts">
import { ref, watch } from "vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import type { AddMemberPayload } from "@/api/modules/organizations";

const props = defineProps<{
  open: boolean;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "create", payload: AddMemberPayload): void;
}>();

const userId = ref("");
const role = ref<AddMemberPayload["role"]>("member");
const uuidError = ref("");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      userId.value = "";
      role.value = "member";
      uuidError.value = "";
    }
  }
);

function handleSubmit() {
  const trimmed = userId.value.trim();
  if (!UUID_REGEX.test(trimmed)) {
    uuidError.value = "Enter a valid user UUID (e.g. 550e8400-e29b-41d4-a716-446655440000).";
    return;
  }
  uuidError.value = "";
  emit("create", {
    user_id: trimmed,
    role: role.value,
  });
}
</script>

<template>
  <ModalDialog :show="open" title="New Member" :error-message="errorMessage" @close="emit('close')">
    <form @submit.prevent="handleSubmit" class="modal-form">
      <div class="form-group mb-0">
        <label class="form-label" for="member-user-id">User ID (UUID) *</label>
        <input
          id="member-user-id"
          v-model="userId"
          type="text"
          placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
          required
          class="form-input font-mono"
          :class="{ 'border-error!': uuidError || fieldErrors?.user_id }"
          @input="uuidError = ''"
        />
        <FormFieldError :error="uuidError || fieldErrors?.user_id" />
        <span v-if="!uuidError && !fieldErrors?.user_id" class="field-hint">
          UUID identifier of the existing user account to add.
        </span>
      </div>

      <div class="form-group mb-0">
        <label class="form-label" for="member-role">Role *</label>
        <select
          id="member-role"
          v-model="role"
          class="form-select"
          :class="{ 'border-error!': fieldErrors?.role }"
          required
        >
          <option value="member">Member — Read-only access</option>
          <option value="staff">Staff — Create and update records</option>
          <option value="admin">Admin — Approve workflows and configure structure</option>
          <option value="owner">Owner — Full organization control</option>
        </select>
        <FormFieldError :error="fieldErrors?.role" />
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
          :disabled="isLoading || !userId.trim()"
        >
          {{ isLoading ? "Adding..." : "Add Member" }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
