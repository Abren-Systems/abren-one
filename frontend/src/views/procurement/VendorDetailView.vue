<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowUpRight, Mail, MapPin, Pencil, Phone } from "@lucide/vue";
import { parseApiError } from "@/api/client";
import { procurementApi } from "@/api/modules/procurement";
import { usePermissions } from "@/composables/usePermissions";
import { handleRowClick } from "@/composables/useRowNavigation";
import { useToastStore } from "@/stores/toast";
import type { CreateVendorPayload, PurchaseOrder, VendorDetail } from "@/types/procurement";
import PageShell from "@/components/common/PageShell.vue";
import DetailTabs, { type DetailTabItem } from "@/components/common/DetailTabs.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import CreateVendorModal from "@/components/procurement/CreateVendorModal.vue";

const route = useRoute();
const router = useRouter();
const toastStore = useToastStore();
const { can } = usePermissions();
const vendorId = computed(() => String(route.params.id || ""));

const vendor = ref<VendorDetail | null>(null);
const orders = ref<PurchaseOrder[]>([]);
const activeTab = ref("overview");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const showEditModal = ref(false);
const showDeactivateModal = ref(false);

const tabs = computed<DetailTabItem[]>(() => [
  { id: "overview", label: "Overview" },
  { id: "orders", label: "Purchase Orders", count: orders.value.length },
]);

async function loadVendorDetail() {
  if (!vendorId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const [vendorRes, ordersPage] = await Promise.all([
      procurementApi.getVendor(vendorId.value),
      procurementApi.getOrders({ vendor_id: vendorId.value, limit: 100 }).catch(() => null),
    ]);
    vendor.value = vendorRes;
    orders.value = Array.isArray(ordersPage?.results) ? ordersPage.results : [];
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load vendor details.").message;
  } finally {
    isLoading.value = false;
  }
}

async function handleSaveEdit(payload: CreateVendorPayload) {
  if (!vendor.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  fieldErrors.value = {};
  try {
    await procurementApi.updateVendor(vendor.value.id, payload);
    toastStore.success("Vendor updated successfully.");
    showEditModal.value = false;
    await loadVendorDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to update vendor.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

async function confirmDeactivate() {
  if (!vendor.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    await procurementApi.deactivateVendor(vendor.value.id);
    toastStore.success("Vendor deactivated.");
    showDeactivateModal.value = false;
    await loadVendorDetail();
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to deactivate vendor.").message;
  } finally {
    isLoading.value = false;
  }
}

watch(vendorId, loadVendorDetail);
onMounted(loadVendorDetail);
</script>

<template>
  <PageShell
    :title="vendor?.name || 'Vendor Details'"
    :subtitle="vendor ? `${vendor.vendor_type} supplier profile` : 'Commercial supplier details and order history'"
    :back-to="{ label: 'Back to Vendors', to: '/procurement/vendors' }"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!vendor"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <div v-if="vendor" class="flex items-center gap-2 flex-wrap">
        <StatusBadge :status="vendor.is_active ? 'active' : 'deactivated'" />
        <StatusBadge :status="vendor.verification_status" />
      </div>
    </template>

    <template #actions>
      <button
        v-if="vendor && can('procurement:create_vendor')"
        type="button"
        class="btn btn-secondary btn-sm inline-flex items-center gap-1.5"
        @click="errorMessage = null; fieldErrors = {}; showEditModal = true"
      >
        <Pencil :size="14" aria-hidden="true" />
        <span>Edit Vendor</span>
      </button>
      <button
        v-if="vendor && vendor.is_active && can('procurement:deactivate_vendor')"
        type="button"
        class="btn btn-soft-danger btn-sm"
        @click="errorMessage = null; showDeactivateModal = true"
      >
        Deactivate
      </button>
    </template>

    <div v-if="vendor" class="flex flex-col gap-5">
      <DetailTabs v-model="activeTab" :tabs="tabs" aria-label="Vendor detail sections" />

      <div v-if="activeTab === 'overview'" class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div class="card flex flex-col gap-3">
          <h2 class="text-base font-semibold text-highlighted">Contact Information</h2>
          <dl class="flex flex-col gap-3 text-sm">
            <div>
              <dt class="text-xs text-muted">Primary Contact</dt>
              <dd class="font-medium text-highlighted mt-0.5">{{ vendor.contact_name || "—" }}</dd>
            </div>
            <div class="flex items-center gap-2">
              <Mail :size="14" class="text-muted shrink-0" aria-hidden="true" />
              <span class="text-highlighted">{{ vendor.email || "No email on record" }}</span>
            </div>
            <div class="flex items-center gap-2">
              <Phone :size="14" class="text-muted shrink-0" aria-hidden="true" />
              <span class="text-highlighted">{{ vendor.phone || "No phone on record" }}</span>
            </div>
            <div class="flex items-start gap-2">
              <MapPin :size="14" class="text-muted shrink-0 mt-0.5" aria-hidden="true" />
              <span class="text-toned">{{ vendor.address || "No address on record" }}</span>
            </div>
          </dl>
        </div>

        <div class="card flex flex-col gap-3">
          <h2 class="text-base font-semibold text-highlighted">Commercial Terms</h2>
          <dl class="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt class="text-xs text-muted">Tax ID</dt>
              <dd class="code-cell mt-0.5">{{ vendor.tax_id || "—" }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Country</dt>
              <dd class="font-medium text-highlighted mt-0.5">{{ vendor.country || "—" }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Default Currency</dt>
              <dd class="code-cell mt-0.5">{{ vendor.default_currency }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Payment Terms</dt>
              <dd class="font-medium text-highlighted mt-0.5">{{ vendor.default_payment_terms || "—" }}</dd>
            </div>
          </dl>
          <p v-if="vendor.notes" class="text-sm text-toned pt-2 border-t border-default">
            {{ vendor.notes }}
          </p>
          <p
            v-if="!vendor.is_active && vendor.deactivation_reason"
            class="text-sm text-error bg-error-50 border border-error-200 rounded-sm px-3 py-2"
          >
            Deactivation reason: {{ vendor.deactivation_reason }}
          </p>
        </div>
      </div>

      <div v-else-if="activeTab === 'orders'">
        <EmptyState
          v-if="orders.length === 0"
          title="No Purchase Orders"
          message="No purchase orders have been placed with this vendor yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Vendor purchase orders">
          <table class="data-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Status</th>
                <th class="num-col">Total Amount</th>
                <th>Payment Terms</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="po in orders"
                :key="po.id"
                class="cursor-pointer"
                @click="handleRowClick($event, () => router.push(`/procurement/orders/${po.id}`))"
              >
                <td class="code-cell">
                  <router-link
                    :to="`/procurement/orders/${po.id}`"
                    class="inline-flex items-center gap-1 font-bold text-highlighted hover:text-primary no-underline"
                  >
                    <span>{{ po.order_number }}</span>
                    <ArrowUpRight :size="12" aria-hidden="true" />
                  </router-link>
                </td>
                <td><StatusBadge :status="po.status" /></td>
                <td class="num-col font-mono font-bold tabular-nums">{{ po.currency }} {{ po.total_amount }}</td>
                <td>{{ po.payment_terms || "—" }}</td>
                <td class="tabular-nums text-muted">{{ new Date(po.created_at).toLocaleDateString() }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <CreateVendorModal
      :show="showEditModal"
      :vendor="vendor"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @submit="handleSaveEdit"
    />

    <ModalDialog
      :show="showDeactivateModal"
      title="Deactivate Supplier"
      max-width="440px"
      :error-message="errorMessage"
      @close="showDeactivateModal = false"
    >
      <p class="text-sm text-toned leading-relaxed">
        Are you sure you want to deactivate <strong>{{ vendor?.name }}</strong>?
        Deactivated suppliers cannot be selected on new purchase orders.
      </p>
      <template #footer>
        <button type="button" class="btn btn-secondary" :disabled="isLoading" @click="showDeactivateModal = false">
          Cancel
        </button>
        <button type="button" class="btn btn-danger" :disabled="isLoading" @click="confirmDeactivate">
          {{ isLoading ? "Deactivating..." : "Deactivate Supplier" }}
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
