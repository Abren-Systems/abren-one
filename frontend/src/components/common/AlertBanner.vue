<script setup lang="ts">
import { AlertCircle, CheckCircle2, X } from "lucide-vue-next";

defineProps<{
  type: "error" | "success";
  message: string;
}>();

const emit = defineEmits<{
  (e: "dismiss"): void;
}>();
</script>

<template>
  <div
    class="alert"
    :class="type === 'error' ? 'alert-error' : 'alert-success'"
    :role="type === 'error' ? 'alert' : 'status'"
  >
    <div class="flex items-center gap-2.5 min-w-0">
      <AlertCircle v-if="type === 'error'" :size="16" class="shrink-0" aria-hidden="true" />
      <CheckCircle2 v-else :size="16" class="shrink-0" aria-hidden="true" />
      <span class="truncate">{{ message }}</span>
    </div>
    <button
      type="button"
      class="alert-close inline-flex items-center justify-center rounded-sm p-1 hover:bg-black/5"
      aria-label="Dismiss message"
      @click="emit('dismiss')"
    >
      <X :size="15" />
    </button>
  </div>
</template>
