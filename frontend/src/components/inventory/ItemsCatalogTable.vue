<script setup lang="ts">
import { computed } from "vue";
import { Search } from "@lucide/vue";
import type { ListItemsParams } from "@/api/modules/inventory";
import type { ItemCategory, ItemSummary } from "@/types/inventory";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

withDefaults(
  defineProps<{
    items: ItemSummary[];
    categories: ItemCategory[];
    page?: number;
    pageSize?: number;
    totalItems?: number;
    isLoading?: boolean;
  }>(),
  {
    page: 1,
    pageSize: 25,
    totalItems: undefined,
    isLoading: false,
  }
);

const emit = defineEmits<{
  (e: "create-category"): void;
  (e: "create-item"): void;
  (e: "edit-item", itemId: string): void;
  (e: "add-batch", itemId: string): void;
  (e: "view-item", itemId: string): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListItemsParams): void;
  (e: "initialFilters", filters: ListItemsParams): void;
}>();

const search = useUrlQueryParam("q", "");
const categoryFilter = useUrlQueryParam("category", "");

const hasActiveFilters = computed(
  () => Boolean(search.value.trim()) || Boolean(categoryFilter.value)
);

useServerFilters<ListItemsParams>({
  getFilters: () => ({
    search: search.value.trim() || undefined,
    category_id: categoryFilter.value || undefined,
  }),
  immediateSources: [categoryFilter],
  debouncedSources: [search],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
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

    <div v-if="items.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Catalog Items"
        :message="
          !hasActiveFilters
            ? 'No inventory items defined yet. Create categories and items to start tracking warehouse balances.'
            : 'No items match your search or category filter.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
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
            <tr
              v-for="item in items"
              :key="item.id"
              class="cursor-pointer"
              @click="handleRowClick($event, () => emit('view-item', item.id))"
            >
            <td class="code-cell">{{ item.item_code }}</td>
            <td><strong>{{ item.name }}</strong></td>
            <td>{{ item.category_name }}</td>
            <td>{{ item.unit_of_measure }}</td>
            <td>
              <span class="pill-badge capitalize">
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
              <StatusBadge :status="item.is_active ? 'active' : 'inactive'" />
            </td>
            <td>
              <div class="flex gap-1.5">
                <button
                  v-if="can('inventory:create_item')"
                  type="button"
                  class="btn btn-secondary btn-xs"
                  @click.stop="emit('edit-item', item.id)"
                >
                  Edit
                </button>
                <button
                  v-if="item.track_batches && can('inventory:add_batch')"
                  type="button"
                  class="btn btn-secondary btn-xs"
                  @click="emit('add-batch', item.id)"
                >
                  + Batch
                </button>
                <button
                  type="button"
                  class="btn btn-secondary btn-xs"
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
      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? items.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
