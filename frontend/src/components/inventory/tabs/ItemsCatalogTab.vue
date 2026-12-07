<script setup lang="ts">
import { ref, computed } from "vue";
import { Search } from "lucide-vue-next";
import type { ItemCategory, ItemSummary } from "@/types/inventory";
import { usePermissions } from "@/composables/usePermissions";

const props = defineProps<{
  items: ItemSummary[];
  categories: ItemCategory[];
}>();

const emit = defineEmits<{
  (e: "create-category"): void;
  (e: "create-item"): void;
  (e: "add-batch", itemId: string): void;
  (e: "view-item", itemId: string): void;
}>();

const search = ref("");
const categoryFilter = ref("");

const filteredItems = computed(() => {
  return props.items.filter((i) => {
    const matchesSearch =
      !search.value ||
      i.name.toLowerCase().includes(search.value.toLowerCase()) ||
      i.item_code.toLowerCase().includes(search.value.toLowerCase());
    const matchesCat =
      !categoryFilter.value || i.category_id === categoryFilter.value;
    return matchesSearch && matchesCat;
  });
});

const { can } = usePermissions();
</script>

<template>
  <div>
    <div class="toolbar mb-4">
      <div class="search-filters">
        <div class="search-input-wrap">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="search"
            type="search"
            placeholder="Search items by code or name..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="categoryFilter" class="filter-select">
          <option value="">All Categories</option>
          <option v-for="c in categories" :key="c.id" :value="c.id">
            {{ c.name }}
          </option>
        </select>
      </div>
      <div class="flex gap-2">
        <button
          v-if="can('inventory:create_category')"
          type="button"
          class="btn btn-secondary btn-sm"
          @click="emit('create-category')"
        >
          + Category
        </button>
        <button
          v-if="can('inventory:create_item')"
          type="button"
          class="btn btn-primary btn-sm"
          @click="emit('create-item')"
        >
          + New Item
        </button>
      </div>
    </div>

    <div class="card table-card" tabindex="0" role="region" aria-label="Items catalog table">
      <table class="data-table">
        <thead>
          <tr>
            <th>Item Code</th>
            <th>Name</th>
            <th>Category</th>
            <th>UOM</th>
            <th>Type</th>
            <th>Batch / Expiry</th>
            <th class="num-col">Reorder Threshold</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="filteredItems.length === 0">
            <td colspan="9" class="text-center text-muted py-8!">No cataloged items found.</td>
          </tr>
          <tr v-for="item in filteredItems" :key="item.id">
            <td class="code-cell">{{ item.item_code }}</td>
            <td>{{ item.name }}</td>
            <td>{{ item.category_name }}</td>
            <td>{{ item.unit_of_measure }}</td>
            <td>
              <span class="inline-block px-1.5 py-0.5 bg-elevated rounded-sm text-xs font-medium text-muted">
                {{ item.item_type }}
              </span>
            </td>
            <td>
              <div class="flex gap-1.5">
                <span
                  v-if="item.track_batches"
                  class="inline-block px-1.5 py-0.5 bg-primary-50 text-primary-700 rounded-sm text-xs font-medium"
                >
                  Batches
                </span>
                <span
                  v-if="item.track_expiry"
                  class="inline-block px-1.5 py-0.5 bg-warning-50 text-warning-700 rounded-sm text-xs font-medium"
                >
                  Expiry
                </span>
                <span v-if="!item.track_batches && !item.track_expiry">—</span>
              </div>
            </td>
            <td class="num-col font-mono">{{ item.reorder_threshold }}</td>
            <td>
              <span
                class="inline-flex px-2 py-0.5 rounded-full border text-xs font-semibold"
                :class="
                  item.is_active
                    ? 'bg-success-50 text-success-800 border-success-200'
                    : 'bg-elevated text-muted border-default'
                "
              >
                {{ item.is_active ? "Active" : "Inactive" }}
              </span>
            </td>
            <td>
              <div class="flex gap-1.5">
                <button
                  v-if="item.track_batches && can('inventory:add_batch')"
                  type="button"
                  class="px-2 py-1 text-xs font-medium rounded-xs border border-default bg-transparent text-highlighted hover:bg-elevated cursor-pointer"
                  @click="emit('add-batch', item.id)"
                >
                  + Batch
                </button>
                <button
                  type="button"
                  class="px-2 py-1 text-xs font-medium rounded-xs border border-default bg-transparent text-highlighted hover:bg-elevated cursor-pointer"
                  @click="emit('view-item', item.id)"
                >
                  Details
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
