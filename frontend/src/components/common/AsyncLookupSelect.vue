<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { Search } from "@lucide/vue";

export interface LookupOption {
  value: string;
  label: string;
}

const props = withDefaults(
  defineProps<{
    id?: string;
    modelValue: string;
    options: LookupOption[];
    fetchOptions?: (search: string) => Promise<LookupOption[]>;
    placeholder?: string;
    searchPlaceholder?: string;
    required?: boolean;
    allowEmpty?: boolean;
    disabled?: boolean;
    invalid?: boolean;
    ariaLabel?: string;
  }>(),
  {
    id: undefined,
    fetchOptions: undefined,
    placeholder: "Select option",
    searchPlaceholder: "Type to search...",
    required: false,
    allowEmpty: false,
    disabled: false,
    invalid: false,
    ariaLabel: undefined,
  }
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
}>();

const searchTerm = ref("");
const isSearching = ref(false);
const remoteOptions = ref<LookupOption[] | null>(null);
let searchTimer: ReturnType<typeof setTimeout> | null = null;
let requestCounter = 0;

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

watch(searchTerm, (raw) => {
  if (searchTimer) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }
  const term = raw.trim();
  if (!term || !props.fetchOptions) {
    requestCounter += 1;
    remoteOptions.value = null;
    isSearching.value = false;
    return;
  }

  const fetchFn = props.fetchOptions;
  isSearching.value = true;
  searchTimer = setTimeout(async () => {
    const seq = ++requestCounter;
    try {
      const results = await fetchFn(term);
      if (seq === requestCounter) {
        remoteOptions.value = results;
      }
    } catch {
      if (seq === requestCounter) {
        remoteOptions.value = null;
      }
    } finally {
      if (seq === requestCounter) {
        isSearching.value = false;
      }
    }
  }, 250);
});

const visibleOptions = computed<LookupOption[]>(() => {
  const term = searchTerm.value.trim().toLowerCase();
  const base =
    remoteOptions.value !== null
      ? remoteOptions.value
      : term
        ? props.options.filter((opt) => opt.label.toLowerCase().includes(term))
        : props.options;

  if (props.modelValue && !base.some((opt) => opt.value === props.modelValue)) {
    const selected = props.options.find((opt) => opt.value === props.modelValue);
    if (selected) {
      return [selected, ...base];
    }
  }
  return base;
});

function onSelectChange(event: Event) {
  emit("update:modelValue", (event.target as HTMLSelectElement).value);
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <div class="search-input-wrap">
      <Search :size="13" class="search-input-icon" aria-hidden="true" />
      <input
        v-model="searchTerm"
        type="search"
        :placeholder="searchPlaceholder"
        :disabled="disabled"
        :aria-label="`${ariaLabel || placeholder} search`"
        class="search-input search-input--with-icon min-block-size-8! py-1! text-xs!"
      />
    </div>
    <select
      :id="id"
      :value="modelValue"
      :required="required"
      :disabled="disabled"
      :aria-label="ariaLabel"
      class="form-select"
      :class="{ 'border-error!': invalid }"
      @change="onSelectChange"
    >
      <option value="" :disabled="!allowEmpty">{{ placeholder }}</option>
      <option v-for="opt in visibleOptions" :key="opt.value" :value="opt.value">
        {{ opt.label }}
      </option>
    </select>
    <span v-if="isSearching" class="text-[0.7rem] text-muted">Searching server...</span>
  </div>
</template>
