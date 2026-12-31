<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useInventory } from "@/composables/useInventory";
import type { ItemDetail } from "@/types/inventory";
import PageShell from "@/components/common/PageShell.vue";
import ItemsCatalogTable from "@/components/inventory/ItemsCatalogTable.vue";
import CreateItemModal from "@/components/inventory/modals/CreateItemModal.vue";
import CreateCategoryModal from "@/components/inventory/modals/CreateCategoryModal.vue";
import AddBatchModal from "@/components/inventory/modals/AddBatchModal.vue";

const router = useRouter();

const {
  categories,
  items,
  itemsLoaded,
  itemsPagination,
  selectedItem,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  fetchItemDetail,
  createCategory,
  createItem,
  updateItem,
  createBatch,
  clearMessages,
} = useInventory("items");

const showItemModal = ref(false);
const editingItem = ref<ItemDetail | null>(null);
const showCreateCategory = ref(false);
const showAddBatch = ref(false);
const selectedBatchItemId = ref("");

function openCreateItem() {
  clearMessages();
  editingItem.value = null;
  showItemModal.value = true;
}

async function openEditItem(id: string) {
  clearMessages();
  await fetchItemDetail(id);
  if (selectedItem.value) {
    editingItem.value = selectedItem.value;
    showItemModal.value = true;
  }
}

function openCreateCategory() {
  clearMessages();
  showCreateCategory.value = true;
}

function onAddBatch(itemId: string) {
  clearMessages();
  selectedBatchItemId.value = itemId;
  showAddBatch.value = true;
}

async function handleItemSubmit(data: Parameters<typeof createItem>[0] & { is_active?: boolean }) {
  try {
    if (editingItem.value) {
      await updateItem(editingItem.value.id, {
        category_id: data.category_id,
        name: data.name,
        description: data.description,
        unit_of_measure: data.unit_of_measure,
        item_type: data.item_type,
        track_batches: data.track_batches,
        track_expiry: data.track_expiry,
        reorder_threshold: data.reorder_threshold,
        default_unit_cost: data.default_unit_cost,
        is_active: data.is_active,
      });
    } else {
      await createItem(data);
    }
    showItemModal.value = false;
    editingItem.value = null;
  } catch {
    // Handled by composable
  }
}

async function handleCreateCategory(data: Parameters<typeof createCategory>[0]) {
  try {
    await createCategory(data);
    showCreateCategory.value = false;
  } catch {
    // Handled by composable
  }
}

async function handleCreateBatch(data: {
  itemId: string;
  batch_number: string;
  manufacture_date?: string;
  expiry_date?: string;
}) {
  try {
    await createBatch(data.itemId, data);
    showAddBatch.value = false;
  } catch {
    // Handled by composable
  }
}

function handleViewItem(id: string) {
  void router.push(`/inventory/items/${id}`);
}
</script>

<template>
  <PageShell
    class="inventory-view"
    title="Items"
    subtitle="Master catalog items, categories, and batch/expiry tracking rules."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!itemsLoaded && items.length === 0 && categories.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <ItemsCatalogTable
      :items="items"
      :categories="categories"
      :page="itemsPagination.page"
      :page-size="itemsPagination.pageSize"
      :total-items="itemsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="itemsPagination.setPage"
      @update:page-size="itemsPagination.setPageSize"
      @filters-change="itemsPagination.setFilters"
      @initial-filters="itemsPagination.initFilters"
      @create-item="openCreateItem"
      @edit-item="openEditItem"
      @create-category="openCreateCategory"
      @add-batch="onAddBatch"
      @view-item="handleViewItem"
    />

    <CreateItemModal
      :show="showItemModal"
      :item="editingItem"
      :categories="categories"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showItemModal = false"
      @submit="handleItemSubmit"
    />

    <CreateCategoryModal
      :show="showCreateCategory"
      :categories="categories"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showCreateCategory = false"
      @submit="handleCreateCategory"
    />

    <AddBatchModal
      :show="showAddBatch"
      :item-id="selectedBatchItemId"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showAddBatch = false"
      @submit="handleCreateBatch"
    />
  </PageShell>
</template>
