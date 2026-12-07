<script setup lang="ts">
import { FolderOpen } from "lucide-vue-next";

defineProps<{
  title: string;
  message?: string;
}>();
</script>

<template>
  <div
    class="flex flex-col items-center justify-center text-center px-7 py-14 my-6 bg-muted/70 border border-dashed border-default rounded-xl"
  >
    <div class="mb-4" aria-hidden="true">
      <slot name="icon">
        <div
          class="size-13 rounded-full bg-elevated text-muted flex items-center justify-center"
        >
          <FolderOpen :size="28" />
        </div>
      </slot>
    </div>
    <h3 class="empty-state-title m-0 text-[1.0625rem] font-semibold tracking-tight text-highlighted">
      {{ title }}
    </h3>
    <p
      v-if="message"
      class="empty-state-message mt-1.5 mb-0 text-sm text-muted max-w-105 leading-relaxed"
    >
      {{ message }}
    </p>
    <div v-if="$slots.action" class="mt-5">
      <slot name="action"></slot>
    </div>
  </div>
</template>
