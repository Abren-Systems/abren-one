<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { MapPin, Pencil, Plus } from "@lucide/vue";
import { parseApiError } from "@/api/client";
import { inventoryApi } from "@/api/modules/inventory";
import { usePermissions } from "@/composables/usePermissions";
import { useToastStore } from "@/stores/toast";
import type { StockBalance, WarehouseDetail } from "@/types/inventory";
import PageShell from "@/components/common/PageShell.vue";
import DetailTabs, { type DetailTabItem } from "@/components/common/DetailTabs.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import CreateWarehouseModal from "@/components/inventory/modals/CreateWarehouseModal.vue";
import AddLocationModal from "@/components/inventory/modals/AddLocationModal.vue";

const route = useRoute();
const toastStore = useToastStore();
const { can } = usePermissions();
const warehouseId = computed(() => String(route.params.id || ""));

const warehouse = ref<WarehouseDetail | null>(null);
const balances = ref<StockBalance[]>([]);
const activeTab = ref("overview");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const showEditModal = ref(false);
const showLocationModal = ref(false);

const tabs = computed<DetailTabItem[]>(() => [
  { id: "overview", label: "Overview" },
  { id: "locations", label: "Locations", count: warehouse.value?.locations.length ?? 0 },
  { id: "balances", label: "Balances", count: balances.value.length },
]);

async function loadWarehouseDetail() {
  if (!warehouseId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const [detailRes, balancesPage] = await Promise.all([
      inventoryApi.getWarehouseDetail(warehouseId.value),
      inventoryApi.getBalances({ warehouse_id: warehouseId.value, limit: 100 }).catch(() => null),
    ]);
    warehouse.value = detailRes;
    balances.value = Array.isArray(balancesPage?.results) ? balancesPage.results : [];
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load warehouse details.").message;
  } finally {
    isLoading.value = false;
  }
}

async function handleSaveEdit(data: {
  name: string;
  warehouse_type: string;
  address?: string;
  is_active?: boolean;
}) {
  if (!warehouse.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  fieldErrors.value = {};
  try {
    await inventoryApi.updateWarehouse(warehouse.value.id, data);
    toastStore.success("Warehouse updated successfully.");
    showEditModal.value = false;
    await loadWarehouseDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to update warehouse.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

async function handleAddLocation(data: { warehouseId: string; name: string; code: string }) {
  isLoading.value = true;
  errorMessage.value = null;
  fieldErrors.value = {};
  try {
    await inventoryApi.createLocation(data.warehouseId, { name: data.name, code: data.code });
    toastStore.success("Location added successfully.");
    showLocationModal.value = false;
    await loadWarehouseDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to add location.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

watch(warehouseId, loadWarehouseDetail);
onMounted(loadWarehouseDetail);
</script>

<template>
  <PageShell
    :title="warehouse?.name || 'Warehouse Details'"
    :subtitle="warehouse ? `${warehouse.code} · ${warehouse.warehouse_type.replace(/_/g, ' ')}` : 'Storage facility profile, bins, and balances'"
    :back-to="{ label: 'Back to Warehouses', to: '/inventory/warehouses' }"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!warehouse"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <StatusBadge v-if="warehouse" :status="warehouse.is_active ? 'active' : 'inactive'" />
    </template>

    <template #actions>
      <button
        v-if="warehouse && can('inventory:add_location')"
        type="button"
        class="btn btn-secondary btn-sm inline-flex items-center gap-1.5"
        @click="errorMessage = null; fieldErrors = {}; showLocationModal = true"
      >
        <Plus :size="14" aria-hidden="true" />
        <span>Add Location</span>
      </button>
      <button
        v-if="warehouse && can('inventory:create_warehouse')"
        type="button"
        class="btn btn-secondary btn-sm inline-flex items-center gap-1.5"
        @click="errorMessage = null; fieldErrors = {}; showEditModal = true"
      >
        <Pencil :size="14" aria-hidden="true" />
        <span>Edit Warehouse</span>
      </button>
    </template>

    <div v-if="warehouse" class="flex flex-col gap-5">
      <DetailTabs v-model="activeTab" :tabs="tabs" aria-label="Warehouse detail sections" />

      <div v-if="activeTab === 'overview'" class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div class="card flex flex-col gap-3">
          <h2 class="text-base font-semibold text-highlighted">Facility Profile</h2>
          <dl class="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt class="text-xs text-muted">Facility Code</dt>
              <dd class="code-cell mt-0.5">{{ warehouse.code }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Type</dt>
              <dd class="font-medium text-highlighted capitalize mt-0.5">
                {{ warehouse.warehouse_type.replace(/_/g, " ") }}
              </dd>
            </div>
            <div class="col-span-2">
              <dt class="text-xs text-muted flex items-center gap-1">
                <MapPin :size="13" aria-hidden="true" />
                <span>Address</span>
              </dt>
              <dd class="text-toned mt-0.5">{{ warehouse.address || "No address recorded." }}</dd>
            </div>
          </dl>
        </div>

        <div class="card flex flex-col gap-3">
          <h2 class="text-base font-semibold text-highlighted">Storage Summary</h2>
          <dl class="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt class="text-xs text-muted">Internal Locations</dt>
              <dd class="text-lg font-bold text-highlighted tabular-nums">{{ warehouse.locations.length }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Stocked Lines</dt>
              <dd class="text-lg font-bold text-highlighted tabular-nums">{{ balances.length }}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div v-else-if="activeTab === 'locations'">
        <EmptyState
          v-if="warehouse.locations.length === 0"
          title="No Internal Locations"
          message="No bins, zones, or storage locations configured in this warehouse yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Warehouse locations">
          <table class="data-table">
            <thead>
              <tr>
                <th>Location Name</th>
                <th>Code</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="loc in warehouse.locations" :key="loc.id">
                <td><strong>{{ loc.name }}</strong></td>
                <td class="code-cell">{{ loc.code }}</td>
                <td><StatusBadge :status="loc.is_active ? 'active' : 'inactive'" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'balances'">
        <EmptyState
          v-if="balances.length === 0"
          title="No Stock Balances"
          message="No inventory stock is currently held in this warehouse."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Warehouse stock balances">
          <table class="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Location</th>
                <th>Batch</th>
                <th class="num-col">On Hand</th>
                <th class="num-col">Available</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="bal in balances" :key="bal.id">
                <td>
                  <router-link
                    :to="`/inventory/items/${bal.item_id}`"
                    class="font-semibold text-highlighted hover:text-primary no-underline"
                  >
                    {{ bal.item_name }}
                  </router-link>
                </td>
                <td>{{ bal.location_name || "—" }}</td>
                <td class="code-cell">{{ bal.batch_number || "—" }}</td>
                <td class="num-col font-mono tabular-nums">{{ bal.quantity_on_hand }}</td>
                <td class="num-col font-mono font-semibold tabular-nums">{{ bal.available_quantity }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <CreateWarehouseModal
      :show="showEditModal"
      :warehouse="warehouse"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @submit="handleSaveEdit"
    />

    <AddLocationModal
      :show="showLocationModal"
      :warehouse-id="warehouseId"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showLocationModal = false"
      @submit="handleAddLocation"
    />
  </PageShell>
</template>
