<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string;
  }>(),
  {
    label: "Loading...",
  }
);
</script>

<template>
  <div
    class="flex flex-col items-center justify-center gap-3 px-4 py-12"
    role="status"
    :aria-label="label"
  >
    <div
      class="size-8 rounded-full border-3 border-default border-t-primary animate-spin"
    />
    <span v-if="label" class="text-sm text-muted">{{ label }}</span>
  </div>
</template>
