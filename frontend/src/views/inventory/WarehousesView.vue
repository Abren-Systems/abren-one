<script setup lang="ts">
import { ref } from "vue";
import { useInventory } from "@/composables/useInventory";
import type { WarehouseDetail } from "@/types/inventory";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import WarehousesDirectory from "@/components/inventory/WarehousesDirectory.vue";
import CreateWarehouseModal from "@/components/inventory/modals/CreateWarehouseModal.vue";
import AddLocationModal from "@/components/inventory/modals/AddLocationModal.vue";

const {
  warehouses,
  selectedWarehouse,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  fetchWarehouseDetail,
  createWarehouse,
  updateWarehouse,
  createLocation,
  clearMessages,
} = useInventory("warehouses");

const showWarehouseModal = ref(false);
const editingWarehouse = ref<WarehouseDetail | null>(null);
const showAddLocation = ref(false);
const selectedWarehouseId = ref("");
const showWarehouseDetail = ref(false);

function openCreateWarehouse() {
  clearMessages();
  editingWarehouse.value = null;
  showWarehouseModal.value = true;
}

async function openEditWarehouse(id: string) {
  clearMessages();
  await fetchWarehouseDetail(id);
  if (selectedWarehouse.value) {
    editingWarehouse.value = selectedWarehouse.value;
    showWarehouseModal.value = true;
  }
}

function onAddLocation(warehouseId: string) {
  clearMessages();
  selectedWarehouseId.value = warehouseId;
  showAddLocation.value = true;
}

async function handleWarehouseSubmit(
  data: Parameters<typeof createWarehouse>[0] & { is_active?: boolean }
) {
  try {
    if (editingWarehouse.value) {
      await updateWarehouse(editingWarehouse.value.id, {
        name: data.name,
        warehouse_type: data.warehouse_type,
        address: data.address,
        is_active: data.is_active,
      });
    } else {
      await createWarehouse(data);
    }
    showWarehouseModal.value = false;
    editingWarehouse.value = null;
  } catch {
    // Handled by composable
  }
}

async function handleCreateLocation(data: { warehouseId: string; name: string; code: string }) {
  try {
    await createLocation(data.warehouseId, data);
    showAddLocation.value = false;
  } catch {
    // Handled by composable
  }
}

async function handleViewWarehouse(id: string) {
  await fetchWarehouseDetail(id);
  if (selectedWarehouse.value) {
    showWarehouseDetail.value = true;
  }
}
</script>

<template>
  <PageShell
    class="inventory-view"
    title="Warehouses"
    subtitle="Storage facilities and internal bin locations."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="warehouses.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <WarehousesDirectory
      :warehouses="warehouses"
      @create-warehouse="openCreateWarehouse"
      @edit-warehouse="openEditWarehouse"
      @add-location="onAddLocation"
      @view-warehouse="handleViewWarehouse"
    />

    <CreateWarehouseModal
      :show="showWarehouseModal"
      :warehouse="editingWarehouse"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showWarehouseModal = false"
      @submit="handleWarehouseSubmit"
    />

    <AddLocationModal
      :show="showAddLocation"
      :warehouse-id="selectedWarehouseId"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showAddLocation = false"
      @submit="handleCreateLocation"
    />

    <ModalDialog
      :show="showWarehouseDetail && !!selectedWarehouse"
      :title="
        selectedWarehouse
          ? `${selectedWarehouse.name} (${selectedWarehouse.code})`
          : 'Warehouse Details'
      "
      max-width="560px"
      @close="showWarehouseDetail = false"
    >
      <div v-if="selectedWarehouse" class="flex flex-col gap-4 text-sm">
        <div class="grid grid-cols-2 gap-3 bg-muted p-4 rounded-md border border-default">
          <div>
            <span class="text-xs text-muted block">Type</span>
            <strong class="text-highlighted capitalize">
              {{ selectedWarehouse.warehouse_type.replace(/_/g, " ") }}
            </strong>
          </div>
          <div>
            <span class="text-xs text-muted block">Status</span>
            <strong class="text-highlighted">
              {{ selectedWarehouse.is_active ? "Active" : "Inactive" }}
            </strong>
          </div>
          <div v-if="selectedWarehouse.address" class="col-span-2">
            <span class="text-xs text-muted block">Address</span>
            <span class="text-toned">{{ selectedWarehouse.address }}</span>
          </div>
        </div>

        <div>
          <h3 class="text-xs font-semibold uppercase tracking-wider text-muted mb-2">
            Internal Locations ({{ selectedWarehouse.locations?.length || 0 }})
          </h3>
          <p v-if="!selectedWarehouse.locations?.length" class="text-xs text-muted">
            No bin or zone locations configured yet.
          </p>
          <ul v-else class="list-none flex flex-col gap-1.5">
            <li
              v-for="loc in selectedWarehouse.locations"
              :key="loc.id"
              class="flex items-center justify-between px-3 py-2 rounded-sm border border-default bg-default"
            >
              <span class="font-medium text-highlighted">{{ loc.name }}</span>
              <span class="code-cell">{{ loc.code }}</span>
            </li>
          </ul>
        </div>
      </div>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="showWarehouseDetail = false">
          Close
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
