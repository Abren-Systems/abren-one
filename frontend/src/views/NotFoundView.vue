<script setup lang="ts">
import { useRoute } from "vue-router";
import { Compass } from "@lucide/vue";
import EmptyState from "@/components/common/EmptyState.vue";

const route = useRoute();
</script>

<template>
  <section class="py-12 max-w-xl mx-auto">
    <EmptyState
      title="Page Not Found"
      :message="`No route matches ${route.fullPath}. Check the URL or return to your workspace dashboard.`"
    >
      <template #icon>
        <div
          class="size-11 rounded-md bg-default border border-default shadow-xs text-muted flex items-center justify-center"
        >
          <Compass :size="22" />
        </div>
      </template>
      <template #action>
        <div class="flex items-center justify-center gap-3">
          <UButton to="/" color="primary" size="sm">
            Go to Dashboard
          </UButton>
        </div>
      </template>
    </EmptyState>
  </section>
</template>
