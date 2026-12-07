<script setup lang="ts">
import { FolderOpen } from "lucide-vue-next";

defineProps<{
  title: string;
  message?: string;
}>();
</script>

<template>
  <div
    class="flex flex-col items-center justify-center text-center px-6 py-12 bg-muted/50 border border-dashed border-default rounded-md"
  >
    <div class="mb-3.5" aria-hidden="true">
      <slot name="icon">
        <div
          class="size-11 rounded-md bg-default border border-default shadow-xs text-muted flex items-center justify-center"
        >
          <FolderOpen :size="22" />
        </div>
      </slot>
    </div>
    <h3 class="empty-state-title m-0 text-base font-semibold tracking-tight text-highlighted">
      {{ title }}
    </h3>
    <p
      v-if="message"
      class="empty-state-message mt-1.5 mb-0 text-[0.84375rem] text-muted max-w-md leading-relaxed"
    >
      {{ message }}
    </p>
    <div v-if="$slots.action" class="mt-4">
      <slot name="action"></slot>
    </div>
  </div>
</template>
