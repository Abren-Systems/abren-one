<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { Boxes, Layers, Pencil, Plus } from "@lucide/vue";
import { parseApiError } from "@/api/client";
import { inventoryApi } from "@/api/modules/inventory";
import { usePermissions } from "@/composables/usePermissions";
import { useToastStore } from "@/stores/toast";
import type {
  ItemCategory,
  ItemDetail,
  StockBalance,
  StockLedgerEntry,
} from "@/types/inventory";
import PageShell from "@/components/common/PageShell.vue";
import DetailTabs, { type DetailTabItem } from "@/components/common/DetailTabs.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import CreateItemModal from "@/components/inventory/modals/CreateItemModal.vue";
import AddBatchModal from "@/components/inventory/modals/AddBatchModal.vue";

const route = useRoute();
const toastStore = useToastStore();
const { can } = usePermissions();
const itemId = computed(() => String(route.params.id || ""));

const item = ref<ItemDetail | null>(null);
const categories = ref<ItemCategory[]>([]);
const balances = ref<StockBalance[]>([]);
const ledgerEntries = ref<StockLedgerEntry[]>([]);
const activeTab = ref("overview");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const showEditModal = ref(false);
const showBatchModal = ref(false);

const tabs = computed<DetailTabItem[]>(() => [
  { id: "overview", label: "Overview" },
  { id: "batches", label: "Batches", count: item.value?.batches.length ?? 0 },
  { id: "balances", label: "Balances", count: balances.value.length },
  { id: "movements", label: "Movements", count: ledgerEntries.value.length },
]);

async function loadItemDetail() {
  if (!itemId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const [detailRes, catsPage, balancesPage, ledgerPage] = await Promise.all([
      inventoryApi.getItemDetail(itemId.value),
      inventoryApi.getCategories({ limit: 500 }).catch(() => null),
      inventoryApi.getBalances({ item_id: itemId.value, limit: 100 }).catch(() => null),
      inventoryApi.getLedgerEntries({ item_id: itemId.value, limit: 100 }).catch(() => null),
    ]);
    item.value = detailRes;
    categories.value = Array.isArray(catsPage?.results) ? catsPage.results : [];
    balances.value = Array.isArray(balancesPage?.results) ? balancesPage.results : [];
    ledgerEntries.value = Array.isArray(ledgerPage?.results) ? ledgerPage.results : [];
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load item details.").message;
  } finally {
    isLoading.value = false;
  }
}

async function handleSaveEdit(data: {
  category_id: string;
  name: string;
  description?: string;
  unit_of_measure: string;
  item_type: string;
  track_batches: boolean;
  track_expiry: boolean;
  reorder_threshold: string;
  default_unit_cost: string;
  is_active?: boolean;
}) {
  if (!item.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  fieldErrors.value = {};
  try {
    await inventoryApi.updateItem(item.value.id, data);
    toastStore.success("Item updated successfully.");
    showEditModal.value = false;
    await loadItemDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to update item.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

async function handleAddBatch(data: {
  itemId: string;
  batch_number: string;
  manufacture_date?: string;
  expiry_date?: string;
}) {
  isLoading.value = true;
  errorMessage.value = null;
  fieldErrors.value = {};
  try {
    await inventoryApi.createBatch(data.itemId, {
      batch_number: data.batch_number,
      manufacture_date: data.manufacture_date,
      expiry_date: data.expiry_date,
    });
    toastStore.success("Batch registered successfully.");
    showBatchModal.value = false;
    await loadItemDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to register batch.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

watch(itemId, loadItemDetail);
onMounted(loadItemDetail);
</script>

<template>
  <PageShell
    :title="item?.name || 'Item Details'"
    :subtitle="item ? `${item.item_code} · ${item.category_name}` : 'Catalog item profile, batches, and stock history'"
    :back-to="{ label: 'Back to Items', to: '/inventory/items' }"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!item"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <div v-if="item" class="flex items-center gap-2 flex-wrap">
        <StatusBadge :status="item.is_active ? 'active' : 'inactive'" />
        <span class="pill-badge capitalize">{{ item.item_type }}</span>
      </div>
    </template>

    <template #actions>
      <button
        v-if="item && item.track_batches && can('inventory:add_batch')"
        type="button"
        class="btn btn-secondary btn-sm inline-flex items-center gap-1.5"
        @click="errorMessage = null; fieldErrors = {}; showBatchModal = true"
      >
        <Plus :size="14" aria-hidden="true" />
        <span>Add Batch</span>
      </button>
      <button
        v-if="item && can('inventory:create_item')"
        type="button"
        class="btn btn-secondary btn-sm inline-flex items-center gap-1.5"
        @click="errorMessage = null; fieldErrors = {}; showEditModal = true"
      >
        <Pencil :size="14" aria-hidden="true" />
        <span>Edit Item</span>
      </button>
    </template>

    <div v-if="item" class="flex flex-col gap-5">
      <DetailTabs v-model="activeTab" :tabs="tabs" aria-label="Item detail sections" />

      <div v-if="activeTab === 'overview'" class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div class="card lg:col-span-2 flex flex-col gap-4">
          <h2 class="text-base font-semibold text-highlighted">Specification</h2>
          <p class="text-sm text-toned leading-relaxed">
            {{ item.description || "No description provided for this item." }}
          </p>
          <dl class="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm pt-2 border-t border-default">
            <div>
              <dt class="text-xs text-muted">Item Code</dt>
              <dd class="code-cell mt-0.5">{{ item.item_code }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Category</dt>
              <dd class="font-medium text-highlighted mt-0.5">{{ item.category_name }} ({{ item.category_code }})</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Unit of Measure</dt>
              <dd class="font-medium text-highlighted mt-0.5">{{ item.unit_of_measure }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Reorder Threshold</dt>
              <dd class="font-mono font-semibold text-highlighted tabular-nums mt-0.5">
                {{ item.reorder_threshold }}
              </dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Default Unit Cost</dt>
              <dd class="font-mono font-semibold text-highlighted tabular-nums mt-0.5">
                {{ item.default_unit_cost }}
              </dd>
            </div>
          </dl>
        </div>

        <div class="card flex flex-col gap-4">
          <h2 class="text-base font-semibold text-highlighted">Tracking Rules</h2>
          <dl class="flex flex-col gap-3 text-sm">
            <div class="flex items-center justify-between gap-2">
              <dt class="text-muted flex items-center gap-1.5">
                <Layers :size="14" aria-hidden="true" />
                <span>Batch Tracking</span>
              </dt>
              <dd class="font-semibold text-highlighted">{{ item.track_batches ? "Enabled" : "Disabled" }}</dd>
            </div>
            <div class="flex items-center justify-between gap-2">
              <dt class="text-muted flex items-center gap-1.5">
                <Boxes :size="14" aria-hidden="true" />
                <span>Expiry Tracking</span>
              </dt>
              <dd class="font-semibold text-highlighted">{{ item.track_expiry ? "Enabled" : "Disabled" }}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div v-else-if="activeTab === 'batches'">
        <EmptyState
          v-if="item.batches.length === 0"
          title="No Batches Registered"
          message="No lot or batch records have been registered for this item yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Item batches">
          <table class="data-table">
            <thead>
              <tr>
                <th>Batch Number</th>
                <th>Manufacture Date</th>
                <th>Expiry Date</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="b in item.batches" :key="b.id">
                <td class="code-cell">{{ b.batch_number }}</td>
                <td class="tabular-nums">{{ b.manufacture_date || "—" }}</td>
                <td class="tabular-nums">{{ b.expiry_date || "—" }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'balances'">
        <EmptyState
          v-if="balances.length === 0"
          title="No Stock On Hand"
          message="This item does not currently have any recorded stock balances."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Item stock balances">
          <table class="data-table">
            <thead>
              <tr>
                <th>Warehouse</th>
                <th>Location</th>
                <th>Batch</th>
                <th class="num-col">On Hand</th>
                <th class="num-col">Available</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="bal in balances" :key="bal.id">
                <td><strong>{{ bal.warehouse_name }}</strong></td>
                <td>{{ bal.location_name || "—" }}</td>
                <td class="code-cell">{{ bal.batch_number || "—" }}</td>
                <td class="num-col font-mono tabular-nums">{{ bal.quantity_on_hand }}</td>
                <td class="num-col font-mono font-semibold tabular-nums">{{ bal.available_quantity }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'movements'">
        <EmptyState
          v-if="ledgerEntries.length === 0"
          title="No Movements Recorded"
          message="No stock ledger entries have been posted for this item yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Item movements">
          <table class="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Transaction</th>
                <th>Type</th>
                <th>Warehouse</th>
                <th class="num-col">Quantity</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in ledgerEntries" :key="entry.id">
                <td class="tabular-nums">{{ entry.transaction_date }}</td>
                <td class="code-cell">{{ entry.transaction_number }}</td>
                <td class="capitalize">{{ entry.transaction_type.replace(/_/g, " ") }}</td>
                <td>{{ entry.warehouse_name }}</td>
                <td class="num-col font-mono font-semibold tabular-nums">{{ entry.quantity }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <CreateItemModal
      :show="showEditModal"
      :item="item"
      :categories="categories"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @submit="handleSaveEdit"
    />

    <AddBatchModal
      :show="showBatchModal"
      :item-id="itemId"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showBatchModal = false"
      @submit="handleAddBatch"
    />
  </PageShell>
</template>
