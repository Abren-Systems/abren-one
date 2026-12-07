<script setup lang="ts">
withDefaults(
  defineProps<{
    /** Number of skeleton rows to render */
    rows?: number;
    /** Show a header skeleton bar above the rows */
    header?: boolean;
    /** Width of the header bar (CSS value) */
    headerWidth?: string;
  }>(),
  {
    rows: 4,
    header: false,
    headerWidth: "40%",
  }
);
</script>

<template>
  <div class="skeleton flex flex-col gap-3 py-6 w-full" aria-hidden="true">
    <div
      v-if="header"
      class="skeleton__bar skeleton__bar--header h-6 mb-2 rounded-xs bg-elevated animate-pulse"
      :style="{ width: headerWidth }"
    />
    <div
      v-for="i in rows"
      :key="i"
      class="skeleton__bar h-4 rounded-xs bg-elevated animate-pulse"
      :style="{ width: `${100 - (i % 3) * 12}%` }"
    />
  </div>
</template>
