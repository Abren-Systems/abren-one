<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useInventory } from "@/composables/useInventory";
import type { WarehouseDetail } from "@/types/inventory";
import PageShell from "@/components/common/PageShell.vue";
import WarehousesDirectory from "@/components/inventory/WarehousesDirectory.vue";
import CreateWarehouseModal from "@/components/inventory/modals/CreateWarehouseModal.vue";
import AddLocationModal from "@/components/inventory/modals/AddLocationModal.vue";

const router = useRouter();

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

function handleViewWarehouse(id: string) {
  void router.push(`/inventory/warehouses/${id}`);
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
  </PageShell>
</template>
