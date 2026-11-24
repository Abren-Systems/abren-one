<script setup lang="ts">
import { FolderOpen } from "lucide-vue-next";

defineProps<{
  title: string;
  message?: string;
}>();
</script>

<template>
  <div class="empty-state-card">
    <div class="empty-state-icon" aria-hidden="true">
      <slot name="icon">
        <div class="icon-circle">
          <FolderOpen :size="28" />
        </div>
      </slot>
    </div>
    <h3 class="empty-state-title">{{ title }}</h3>
    <p v-if="message" class="empty-state-message">{{ message }}</p>
    <div v-if="$slots.action" class="empty-state-action">
      <slot name="action"></slot>
    </div>
  </div>
</template>

<style scoped>
.empty-state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 3.5rem 1.75rem;
  background-color: #fafbfc;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-xl);
  margin: 1.5rem 0;
}

.empty-state-icon {
  margin-bottom: 1rem;
}

.icon-circle {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background-color: #f1f5f9;
  color: var(--color-text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-state-title {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--color-text);
}

.empty-state-message {
  margin: 0.375rem 0 0 0;
  font-size: 0.875rem;
  color: var(--color-text-muted);
  max-width: 420px;
  line-height: 1.5;
}

.empty-state-action {
  margin-top: 1.25rem;
}
</style>
