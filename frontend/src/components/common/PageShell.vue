<script setup lang="ts">
import AlertBanner from "@/components/common/AlertBanner.vue";
import SkeletonLoader from "@/components/common/SkeletonLoader.vue";

withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    errorMessage?: string | null;
    successMessage?: string | null;
    isLoading?: boolean;
    isEmpty?: boolean;
  }>(),
  {
    subtitle: undefined,
    errorMessage: null,
    successMessage: null,
    isLoading: false,
    isEmpty: false,
  }
);

const emit = defineEmits<{
  (e: "dismiss-error"): void;
  (e: "dismiss-success"): void;
}>();
</script>

<template>
  <div class="page-container">
    <header class="page-header items-center">
      <div>
        <div class="flex items-center gap-2.5 flex-wrap">
          <h1 class="page-title">{{ title }}</h1>
          <slot name="title-badges" />
        </div>
        <p v-if="subtitle" class="page-subtitle">{{ subtitle }}</p>
      </div>
      <div v-if="$slots.actions" class="flex items-center gap-2.5 flex-wrap">
        <slot name="actions" />
      </div>
    </header>

    <AlertBanner
      v-if="errorMessage"
      type="error"
      :message="errorMessage"
      @dismiss="emit('dismiss-error')"
    />
    <AlertBanner
      v-if="successMessage"
      type="success"
      :message="successMessage"
      @dismiss="emit('dismiss-success')"
    />

    <div v-if="isLoading && isEmpty" class="card">
      <SkeletonLoader :rows="4" :header="true" header-width="220px" />
    </div>

    <slot v-else />
  </div>
</template>
