<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  status: string;
}>();

const variantClass = computed(() => {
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
    case "issued":
    case "adequate":
    case "delivered":
    case "fully_ordered":
    case "fully_fulfilled":
    case "fully_delivered":
    case "open":
    case "success":
      return "badge-success bg-success-50 text-success-800 border-success-200";

    case "proposed":
    case "draft":
    case "submitted":
    case "planned":
    case "partial":
    case "pending":
    case "invited":
    case "pending_inspection":
    case "low_stock":
    case "partially_ordered":
    case "partially_fulfilled":
    case "partially_delivered":
      return "badge-warning bg-warning-50 text-warning-800 border-warning-200";

    case "rejected":
    case "cancelled":
    case "suspended":
    case "revoked":
    case "reversed":
    case "expired":
    case "damaged":
    case "deactivated":
    case "over_delivered":
    case "denied":
    case "failed":
      return "badge-danger bg-error-50 text-error-800 border-error-200";

    case "closed":
    case "inactive":
    case "archived":
    default:
      return "badge-neutral bg-elevated text-toned border-default";
  }
});

const label = computed(() => {
  if (!props.status) return "";
  return props.status
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
});
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 px-2.5 py-0.75 rounded-full border text-xs font-semibold tracking-wide whitespace-nowrap leading-none"
    :class="variantClass"
  >
    <span class="size-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />
    {{ label }}
  </span>
</template>
