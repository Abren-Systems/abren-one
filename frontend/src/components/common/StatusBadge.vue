<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  status: string;
}>();

const variant = computed(() => {
  const s = props.status.toLowerCase();
  switch (s) {
    case "active":
    case "awarded":
    case "approved":
    case "fulfilled":
    case "completed":
    case "posted":
    case "received":
    case "inspected":
    case "delivered":
      return "badge-success";

    case "proposed":
    case "draft":
    case "submitted":
    case "planned":
    case "partial":
    case "pending":
      return "badge-warning";

    case "rejected":
    case "cancelled":
    case "suspended":
    case "reversed":
    case "expired":
    case "damaged":
      return "badge-danger";

    case "closed":
    case "inactive":
    case "archived":
    default:
      return "badge-neutral";
  }
});

const label = computed(() => {
  if (!props.status) return "";
  return props.status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
});
</script>

<template>
  <span class="badge" :class="variant">
    <span class="badge-dot" aria-hidden="true" />
    {{ label }}
  </span>
</template>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.2rem 0.625rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  white-space: nowrap;
  line-height: 1;
}

.badge-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: currentColor;
  flex-shrink: 0;
}

.badge-success {
  background-color: var(--color-success-light, #ecfdf5);
  color: var(--color-success-text, #065f46);
  border: 1px solid var(--color-success-border, #a7f3d0);
}

.badge-warning {
  background-color: var(--color-warning-light, #fffbeb);
  color: var(--color-warning-text, #92400e);
  border: 1px solid var(--color-warning-border, #fde68a);
}

.badge-danger {
  background-color: var(--color-danger-light, #fef2f2);
  color: var(--color-danger-text, #991b1b);
  border: 1px solid var(--color-danger-border, #fecaca);
}

.badge-neutral {
  background-color: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
}
</style>
