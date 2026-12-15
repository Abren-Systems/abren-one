<script setup lang="ts">
import { ref, watch } from "vue";
import type { JournalEntry } from "@/types/finance";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";

const props = defineProps<{
  open: boolean;
  entry: JournalEntry | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  fieldErrors?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "confirm", entryId: string, reason: string): void;
}>();

const reason = ref("");

watch(
  () => [props.open, props.entry] as const,
  ([isOpen]) => {
    if (isOpen) {
      reason.value = "";
    }
  },
  { immediate: true }
);

function handleSubmit() {
  if (!props.entry || !reason.value.trim()) return;
  emit("confirm", props.entry.id, reason.value.trim());
}
</script>

<template>
  <ModalDialog
    :show="open"
    title="Reverse Journal Entry"
    :error-message="errorMessage"
    @close="emit('close')"
  >
    <div v-if="entry" class="flex flex-col gap-4">
      <div class="flex gap-3 px-4 py-3 bg-warning-50 border border-warning-200 rounded-md text-warning-800 text-[0.8125rem] leading-snug">
        <span class="text-base">⚠️</span>
        <div>
          <strong>Accounting Principle:</strong> Posted journal entries are immutable and cannot be edited or deleted. Reversing creates a linked offsetting entry that offsets all debits and credits.
        </div>
      </div>

      <div class="flex flex-col gap-2 px-4 py-3 bg-muted rounded-md border border-default text-sm">
        <div class="flex justify-between items-center">
          <span class="text-muted font-medium">Entry Number:</span>
          <span class="font-mono font-bold text-highlighted">{{ entry.entry_number }}</span>
        </div>
        <div class="flex justify-between items-center">
          <span class="text-muted font-medium">Date:</span>
          <span>{{ entry.entry_date }}</span>
        </div>
        <div class="flex justify-between items-center">
          <span class="text-muted font-medium">Amount:</span>
          <span class="font-bold text-highlighted">{{ entry.total_amount }} {{ entry.currency }}</span>
        </div>
        <div class="flex justify-between items-center gap-4">
          <span class="text-muted font-medium">Original Memo:</span>
          <span class="text-right">{{ entry.memo }}</span>
        </div>
      </div>

      <form @submit.prevent="handleSubmit" class="modal-form">
        <div class="form-group mb-0">
          <label class="form-label" for="rev-reason">Reversal Reason / Justification *</label>
          <textarea
            id="rev-reason"
            v-model="reason"
            rows="3"
            placeholder="Explain why this entry is being reversed (e.g. Inadvertent duplicate entry, incorrect coding)"
            required
            class="form-textarea resize-y"
            :class="{ 'border-error!': fieldErrors?.reason }"
          ></textarea>
          <FormFieldError :error="fieldErrors?.reason" />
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
            class="btn btn-danger"
            :disabled="isLoading || !reason.trim()"
          >
            {{ isLoading ? "Reversing..." : "Confirm Reversal" }}
          </button>
        </div>
      </form>
    </div>
  </ModalDialog>
</template>
