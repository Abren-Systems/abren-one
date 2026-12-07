<script setup lang="ts">
import { ArrowLeft } from "lucide-vue-next";
import AlertBanner from "@/components/common/AlertBanner.vue";
import SkeletonLoader from "@/components/common/SkeletonLoader.vue";

withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    backTo?: { label: string; to: string } | null;
    errorMessage?: string | null;
    successMessage?: string | null;
    isLoading?: boolean;
    isEmpty?: boolean;
  }>(),
  {
    subtitle: undefined,
    backTo: null,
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
    <div v-if="backTo" class="-mb-2">
      <router-link
        :to="backTo.to"
        class="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-highlighted no-underline transition-colors"
      >
        <ArrowLeft :size="13" aria-hidden="true" />
        <span>{{ backTo.label }}</span>
      </router-link>
    </div>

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

    <div v-if="isLoading && isEmpty" class="card">
      <SkeletonLoader :rows="4" :header="true" header-width="220px" />
    </div>

    <slot v-else />
  </div>
</template>
