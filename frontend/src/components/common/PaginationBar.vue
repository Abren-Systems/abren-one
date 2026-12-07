<script setup lang="ts">
import { computed } from "vue";
import { ChevronLeft, ChevronRight } from "lucide-vue-next";

const props = withDefaults(
  defineProps<{
    page: number;
    pageSize: number;
    totalItems: number;
    pageSizes?: number[];
  }>(),
  {
    pageSizes: () => [25, 50, 100],
  }
);

const emit = defineEmits<{
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
}>();

const totalPages = computed(() => Math.max(1, Math.ceil(props.totalItems / props.pageSize)));
const showBar = computed(() => props.totalItems > props.pageSize || props.page > 1);

const startItem = computed(() =>
  props.totalItems === 0 ? 0 : (props.page - 1) * props.pageSize + 1
);
const endItem = computed(() => Math.min(props.totalItems, props.page * props.pageSize));

function onPageSizeChange(e: Event) {
  const size = Number((e.target as HTMLSelectElement).value);
  emit("update:pageSize", size);
  emit("update:page", 1);
}
</script>

<template>
  <nav
    v-if="showBar"
    aria-label="Pagination"
    class="flex items-center justify-between flex-wrap gap-3 px-1 pt-1 text-xs text-muted"
  >
    <div class="flex items-center gap-3">
      <span class="tabular-nums">
        Showing <strong class="text-highlighted">{{ startItem }}–{{ endItem }}</strong> of
        <strong class="text-highlighted">{{ totalItems }}</strong>
      </span>
      <select
        :value="pageSize"
        class="filter-select min-block-size-7! py-1! text-xs!"
        aria-label="Rows per page"
        @change="onPageSizeChange"
      >
        <option v-for="size in pageSizes" :key="size" :value="size">
          {{ size }} / page
        </option>
      </select>
    </div>

    <div class="flex items-center gap-1.5">
      <button
        type="button"
        class="btn btn-secondary btn-xs"
        :disabled="page <= 1"
        aria-label="Previous page"
        @click="emit('update:page', page - 1)"
      >
        <ChevronLeft :size="13" aria-hidden="true" />
        <span>Previous</span>
      </button>
      <span class="px-2 tabular-nums text-toned font-medium">
        Page {{ page }} of {{ totalPages }}
      </span>
      <button
        type="button"
        class="btn btn-secondary btn-xs"
        :disabled="page >= totalPages"
        aria-label="Next page"
        @click="emit('update:page', page + 1)"
      >
        <span>Next</span>
        <ChevronRight :size="13" aria-hidden="true" />
      </button>
    </div>
  </nav>
</template>
