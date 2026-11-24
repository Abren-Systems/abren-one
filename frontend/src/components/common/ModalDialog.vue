<script setup lang="ts">
import { ref, watch, onMounted } from "vue";
import { X } from "lucide-vue-next";

const props = withDefaults(
  defineProps<{
    show: boolean;
    title: string;
    maxWidth?: string;
  }>(),
  {
    maxWidth: "540px",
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
  } else {
    if (dialog.open) {
      dialog.close();
    }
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
    class="native-modal"
    aria-labelledby="modal-title"
    @cancel="onCancel"
    @click="onBackdropClick"
    :style="{ maxWidth }"
  >
    <div class="modal-inner">
      <header class="modal-header">
        <slot name="header">
          <h2 id="modal-title" class="modal-title">{{ title }}</h2>
          <button
            type="button"
            class="modal-close-btn"
            aria-label="Close dialog"
            @click="emit('close')"
          >
            <X :size="18" />
          </button>
        </slot>
      </header>

      <div class="modal-body">
        <slot></slot>
      </div>

      <footer v-if="$slots.footer" class="modal-footer">
        <slot name="footer"></slot>
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
.native-modal {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  padding: 0;
  box-shadow: var(--shadow-xl);
  background-color: var(--color-surface);
  color: var(--color-text);
  width: 90vw;
  margin: auto;
  overflow: hidden;
}

/* Modern overscroll containment per modern-web-guidance */
.native-modal:modal {
  overscroll-behavior: contain;
}

.native-modal::backdrop {
  background-color: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  overflow: hidden;
  overscroll-behavior: contain;
}

.modal-inner {
  display: flex;
  flex-direction: column;
  max-height: 85vh;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.25rem 1.75rem;
  border-bottom: 1px solid var(--color-border);
  background-color: #fafbfc;
}

.modal-title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--color-text);
}

.modal-close-btn {
  background: transparent;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 0.35rem;
  border-radius: var(--radius-md);
  transition: all 0.15s ease;
}

.modal-close-btn:hover {
  color: var(--color-text);
  background-color: #f1f5f9;
}

.modal-body {
  padding: 1.75rem;
  overflow-y: auto;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding: 1.125rem 1.75rem;
  border-top: 1px solid var(--color-border);
  background-color: #f8fafc;
}
</style>
