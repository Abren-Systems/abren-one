<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { X } from "lucide-vue-next";

const props = withDefaults(
  defineProps<{
    show: boolean;
    title: string;
    maxWidth?: string;
    errorMessage?: string | null;
  }>(),
  {
    maxWidth: "540px",
    errorMessage: null,
  }
);

const emit = defineEmits<{
  (e: "close"): void;
}>();

const dialogRef = ref<HTMLDialogElement | null>(null);

function syncDialogState() {
  const dialog = dialogRef.value;
  if (!dialog) return;

  if (props.show) {
    if (!dialog.open) {
      dialog.showModal();
    }
  } else if (dialog.open) {
    dialog.close();
  }
}

watch(() => props.show, syncDialogState);
onMounted(syncDialogState);

function onCancel(e: Event) {
  // Prevent browser default dialog close so Vue state stays in sync
  e.preventDefault();
  emit("close");
}

function onBackdropClick(e: MouseEvent) {
  // Clicks directly on the <dialog> element (outside the inner content box) hit the backdrop
  if (e.target === dialogRef.value) {
    emit("close");
  }
}
</script>

<template>
  <dialog
    ref="dialogRef"
    class="native-modal w-[90vw] m-auto p-0 overflow-hidden rounded-xl border border-default bg-default text-highlighted shadow-xl"
    aria-labelledby="modal-title"
    @cancel="onCancel"
    @click="onBackdropClick"
    :style="{ maxWidth }"
  >
    <div class="flex flex-col max-h-[85vh]">
      <header class="flex items-center justify-between px-7 py-5 border-b border-default bg-muted/60">
        <slot name="header">
          <h2 id="modal-title" class="m-0 text-lg font-semibold tracking-tight text-highlighted">
            {{ title }}
          </h2>
          <button
            type="button"
            class="modal-close-btn flex items-center justify-center p-1.5 rounded-md text-muted hover:text-highlighted hover:bg-elevated bg-transparent border-0 cursor-pointer transition-colors duration-150"
            aria-label="Close dialog"
            @click="emit('close')"
          >
            <X :size="18" />
          </button>
        </slot>
      </header>

      <div class="p-7 overflow-y-auto">
        <div v-if="errorMessage" class="form-error-banner mb-4" role="alert">
          {{ errorMessage }}
        </div>
        <slot></slot>
      </div>

      <footer
        v-if="$slots.footer"
        class="modal-footer flex justify-end gap-3 px-7 py-4.5 border-t border-default bg-muted"
      >
        <slot name="footer"></slot>
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
.native-modal:modal {
  overscroll-behavior: contain;
}

.native-modal::backdrop {
  background-color: color-mix(in srgb, var(--ui-color-neutral-900) 55%, transparent);
  backdrop-filter: blur(4px);
  overflow: hidden;
  overscroll-behavior: contain;
}
</style>
