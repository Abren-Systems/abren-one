<script setup lang="ts">
export interface DetailTabItem {
  id: string;
  label: string;
  count?: number;
}

const props = defineProps<{
  tabs: DetailTabItem[];
  modelValue: string;
  ariaLabel?: string;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", id: string): void;
}>();

function onKeydown(e: KeyboardEvent, index: number) {
  if (props.tabs.length === 0) return;
  let nextIndex: number | null = null;
  if (e.key === "ArrowRight") {
    nextIndex = (index + 1) % props.tabs.length;
  } else if (e.key === "ArrowLeft") {
    nextIndex = (index - 1 + props.tabs.length) % props.tabs.length;
  } else if (e.key === "Home") {
    nextIndex = 0;
  } else if (e.key === "End") {
    nextIndex = props.tabs.length - 1;
  }
  if (nextIndex !== null) {
    e.preventDefault();
    const target = props.tabs[nextIndex];
    if (target) emit("update:modelValue", target.id);
  }
}
</script>

<template>
  <div
    role="tablist"
    :aria-label="ariaLabel || 'Detail sections'"
    class="flex items-center gap-1 border-b border-default overflow-x-auto"
  >
    <button
      v-for="(tab, index) in tabs"
      :key="tab.id"
      type="button"
      role="tab"
      :aria-selected="modelValue === tab.id"
      :tabindex="modelValue === tab.id ? 0 : -1"
      class="detail-tab-btn inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px bg-transparent border-t-0 border-l-0 border-r-0 cursor-pointer whitespace-nowrap transition-colors"
      :class="
        modelValue === tab.id
          ? 'border-primary text-highlighted font-semibold'
          : 'border-transparent text-muted hover:text-highlighted hover:border-border-accented'
      "
      @click="emit('update:modelValue', tab.id)"
      @keydown="onKeydown($event, index)"
    >
      <span>{{ tab.label }}</span>
      <span
        v-if="tab.count !== undefined"
        class="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-xs font-semibold tabular-nums"
        :class="
          modelValue === tab.id
            ? 'bg-primary-50 text-primary'
            : 'bg-elevated text-muted'
        "
      >
        {{ tab.count }}
      </span>
    </button>
  </div>
</template>
