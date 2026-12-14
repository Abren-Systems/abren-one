<script setup lang="ts">
import { ref } from "vue";
import { useInventory } from "@/composables/useInventory";
import type { ItemDetail } from "@/types/inventory";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import ItemsCatalogTable from "@/components/inventory/ItemsCatalogTable.vue";
import CreateItemModal from "@/components/inventory/modals/CreateItemModal.vue";
import CreateCategoryModal from "@/components/inventory/modals/CreateCategoryModal.vue";
import AddBatchModal from "@/components/inventory/modals/AddBatchModal.vue";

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
const showItemDetail = ref(false);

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

async function handleViewItem(id: string) {
  await fetchItemDetail(id);
  if (selectedItem.value) {
    showItemDetail.value = true;
  }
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

    <ModalDialog
      :show="showItemDetail && !!selectedItem"
      :title="selectedItem ? `${selectedItem.item_code} — ${selectedItem.name}` : 'Item Details'"
      max-width="560px"
      @close="showItemDetail = false"
    >
      <div v-if="selectedItem" class="flex flex-col gap-4 text-sm">
        <div class="grid grid-cols-2 gap-3 bg-muted p-4 rounded-md border border-default">
          <div>
            <span class="text-xs text-muted block">Category</span>
            <strong class="text-highlighted">{{ selectedItem.category_name }}</strong>
          </div>
          <div>
            <span class="text-xs text-muted block">Unit / Type</span>
            <strong class="text-highlighted">
              {{ selectedItem.unit_of_measure }} · {{ selectedItem.item_type }}
            </strong>
          </div>
          <div>
            <span class="text-xs text-muted block">Reorder Threshold</span>
            <strong class="font-mono text-highlighted">{{ selectedItem.reorder_threshold }}</strong>
          </div>
          <div>
            <span class="text-xs text-muted block">Default Unit Cost</span>
            <strong class="font-mono text-highlighted">{{ selectedItem.default_unit_cost }}</strong>
          </div>
        </div>
        <p v-if="selectedItem.description" class="text-toned">{{ selectedItem.description }}</p>
      </div>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="showItemDetail = false">Close</button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
