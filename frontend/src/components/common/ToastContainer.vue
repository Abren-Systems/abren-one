<script setup lang="ts">
import { useToastStore } from "@/stores/toast";
import type { Toast } from "@/stores/toast";

const store = useToastStore();

const icons: Record<Toast["kind"], string> = {
  success: "✓",
  error: "✕",
  warning: "⚠",
  info: "ℹ",
};

const kindClasses: Record<Toast["kind"], string> = {
  success: "toast--success bg-success-50 border-success-300 text-success-900",
  error: "toast--error bg-error-50 border-error-300 text-error-900",
  warning: "toast--warning bg-warning-50 border-warning-300 text-warning-900",
  info: "toast--info bg-info-50 border-info-300 text-info-900",
};
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed top-5 right-5 z-[9000] flex flex-col gap-2.5 max-w-100 w-[calc(100vw-2.5rem)] pointer-events-none"
      role="region"
      aria-label="Notifications"
      aria-live="polite"
    >
      <Transition
        v-for="toast in store.toasts"
        :key="toast.id"
        name="toast"
        appear
      >
        <div
          class="flex items-start gap-3 px-4 py-3.5 min-h-12 rounded-md border text-sm font-medium leading-snug shadow-lg pointer-events-auto"
          :class="kindClasses[toast.kind]"
          role="alert"
        >
          <span class="text-base font-bold shrink-0 mt-0.5" aria-hidden="true">{{ icons[toast.kind] }}</span>
          <span class="flex-1">{{ toast.message }}</span>
          <button
            class="toast__close bg-transparent border-0 cursor-pointer text-xl leading-none p-0 text-current opacity-50 hover:opacity-100 shrink-0 -mt-0.5 transition-opacity duration-100"
            type="button"
            :aria-label="`Dismiss: ${toast.message}`"
            @click="store.dismiss(toast.id)"
          >
            ×
          </button>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-enter-active {
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}
.toast-leave-active {
  transition: all 0.2s ease-in;
}
.toast-enter-from {
  opacity: 0;
  transform: translateX(1.5rem) scale(0.96);
}
.toast-leave-to {
  opacity: 0;
  transform: translateX(1.5rem);
}
</style>
