<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { parseApiError } from "@/api/client";
import { procurementApi } from "@/api/modules/procurement";
import { usePermissions } from "@/composables/usePermissions";
import { handleRowClick } from "@/composables/useRowNavigation";
import { useToastStore } from "@/stores/toast";
import type {
  GoodsReceiptNote,
  OrderDeliveryPosition,
  PurchaseOrder,
  RecordGoodsReceiptPayload,
  UpdateDraftPurchaseOrderPayload,
  Vendor,
} from "@/types/procurement";
import PageShell from "@/components/common/PageShell.vue";
import DetailTabs, { type DetailTabItem } from "@/components/common/DetailTabs.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import CreatePurchaseOrderModal from "@/components/procurement/modals/CreatePurchaseOrderModal.vue";
import RecordGoodsReceiptModal from "@/components/procurement/modals/RecordGoodsReceiptModal.vue";
import GoodsReceiptDetailModal from "@/components/procurement/modals/GoodsReceiptDetailModal.vue";

const route = useRoute();
const router = useRouter();
const toastStore = useToastStore();
const { can } = usePermissions();

const orderId = computed(() => String(route.params.id || ""));
const order = ref<PurchaseOrder | null>(null);
const deliveryPosition = ref<OrderDeliveryPosition | null>(null);
const receipts = ref<GoodsReceiptNote[]>([]);
const activeTab = ref("items");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});

const showReceiptModal = ref(false);
const showEditModal = ref(false);
const vendorOptionsList = ref<Vendor[]>([]);
const showCancelModal = ref(false);
const showCloseModal = ref(false);
const selectedReceiptDetail = ref<GoodsReceiptNote | null>(null);
const showReceiptDetailModal = ref(false);
const cancelReason = ref("");

function clearModalErrors() {
  errorMessage.value = null;
  fieldErrors.value = {};
}

function openReceiptModal() {
  clearModalErrors();
  showReceiptModal.value = true;
}

function openCancelModal() {
  clearModalErrors();
  cancelReason.value = "";
  showCancelModal.value = true;
}

function openCloseModal() {
  clearModalErrors();
  showCloseModal.value = true;
}

const tabs = computed<DetailTabItem[]>(() => [
  { id: "items", label: "Overview & Items", count: order.value?.items?.length || 0 },
  { id: "delivery", label: "Delivery Position", count: deliveryPosition.value?.items?.length || 0 },
  { id: "receipts", label: "Goods Receipts", count: receipts.value.length },
]);

async function loadOrderDetail() {
  if (!orderId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const [orderRes, posRes, receiptPage] = await Promise.all([
      procurementApi.getOrder(orderId.value),
      procurementApi.getOrderDeliveryPosition(orderId.value).catch(() => null),
      procurementApi
        .getGoodsReceipts({ purchase_order_id: orderId.value, limit: 500 })
        .catch(() => null),
    ]);
    order.value = orderRes;
    deliveryPosition.value = posRes;
    receipts.value = Array.isArray(receiptPage?.results) ? receiptPage.results : [];
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load purchase order.").message;
  } finally {
    isLoading.value = false;
  }
}

async function handleIssue() {
  if (!order.value) return;
  isLoading.value = true;
  clearModalErrors();
  try {
    await procurementApi.issueOrder(order.value.id);
    toastStore.success("Purchase Order issued to vendor.");
    await loadOrderDetail();
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to issue purchase order.").message;
  } finally {
    isLoading.value = false;
  }
}

async function confirmCancel() {
  if (!order.value || !cancelReason.value.trim()) return;
  isLoading.value = true;
  clearModalErrors();
  try {
    await procurementApi.cancelOrder(order.value.id, cancelReason.value.trim());
    toastStore.success("Purchase Order cancelled.");
    showCancelModal.value = false;
    cancelReason.value = "";
    await loadOrderDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to cancel purchase order.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

async function confirmClose() {
  if (!order.value) return;
  isLoading.value = true;
  clearModalErrors();
  try {
    await procurementApi.closeOrder(order.value.id);
    toastStore.success("Purchase Order closed.");
    showCloseModal.value = false;
    await loadOrderDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to close purchase order.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

async function openReceiptDetail(grn: GoodsReceiptNote) {
  try {
    selectedReceiptDetail.value = await procurementApi.getGoodsReceipt(grn.id);
  } catch {
    selectedReceiptDetail.value = grn;
  }
  showReceiptDetailModal.value = true;
}

async function handleReceiptSubmit(payload: RecordGoodsReceiptPayload) {
  isLoading.value = true;
  clearModalErrors();
  try {
    await procurementApi.createGoodsReceipt(payload);
    toastStore.success("Goods Receipt recorded.");
    showReceiptModal.value = false;
    router.push("/procurement/receipts");
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to record goods receipt.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

async function openEditModal() {
  clearModalErrors();
  try {
    const res = await procurementApi.getVendors({ limit: 500 });
    vendorOptionsList.value = res.results;
  } catch {
    vendorOptionsList.value = [];
  }
  showEditModal.value = true;
}

async function handleSaveDraft(payload: UpdateDraftPurchaseOrderPayload) {
  if (!order.value) return;
  isLoading.value = true;
  clearModalErrors();
  try {
    await procurementApi.updateOrder(order.value.id, payload);
    toastStore.success("Draft purchase order updated.");
    showEditModal.value = false;
    await loadOrderDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to update purchase order.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

watch(orderId, loadOrderDetail);
onMounted(loadOrderDetail);
</script>

<template>
  <PageShell
    :title="order ? `PO ${order.order_number}` : 'Purchase Order'"
    :subtitle="order ? `${order.vendor_name} · ${order.currency} ${Number(order.total_amount).toFixed(2)}` : 'Order details'"
    :back-to="{ label: 'Back to Orders', to: '/procurement/orders' }"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!order"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <div v-if="order" class="flex items-center gap-2 flex-wrap">
        <StatusBadge :status="order.status" />
        <StatusBadge v-if="deliveryPosition" :status="deliveryPosition.delivery_position" />
      </div>
    </template>

    <template #actions>
      <button
        v-if="order?.status === 'draft' && can('procurement:create_order')"
        type="button"
        class="btn btn-secondary btn-sm"
        :disabled="isLoading"
        @click="openEditModal"
      >
        Edit Draft
      </button>
      <button
        v-if="order?.status === 'draft' && can('procurement:issue_order')"
        type="button"
        class="btn btn-primary btn-sm"
        :disabled="isLoading"
        @click="handleIssue"
      >
        Issue Order
      </button>
      <button
        v-if="order?.status === 'issued' && can('procurement:record_receipt')"
        type="button"
        class="btn btn-primary btn-sm"
        @click="openReceiptModal"
      >
        Receive Delivery
      </button>
      <button
        v-if="order?.status === 'issued' && can('procurement:close_order')"
        type="button"
        class="btn btn-secondary btn-sm"
        @click="openCloseModal"
      >
        Close Order
      </button>
      <button
        v-if="order && (order.status === 'draft' || order.status === 'issued') && can('procurement:cancel_order')"
        type="button"
        class="btn btn-danger btn-sm"
        @click="openCancelModal"
      >
        Cancel Order
      </button>
    </template>

    <div v-if="order" class="flex flex-col gap-5">
      <DetailTabs v-model="activeTab" :tabs="tabs" aria-label="Purchase order sections" />

      <div v-if="activeTab === 'items'" class="flex flex-col gap-5">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="card p-4">
            <span class="text-xs font-semibold uppercase tracking-wider text-muted block">Supplier</span>
            <strong class="text-base text-highlighted mt-1 block">{{ order.vendor_name }}</strong>
          </div>
          <div class="card p-4">
            <span class="text-xs font-semibold uppercase tracking-wider text-muted block">Total Commitment</span>
            <strong class="text-lg font-mono text-highlighted mt-1 block tabular-nums">
              {{ order.currency }} {{ Number(order.total_amount).toFixed(2) }}
            </strong>
          </div>
          <div class="card p-4">
            <span class="text-xs font-semibold uppercase tracking-wider text-muted block">Payment Terms</span>
            <strong class="text-sm text-highlighted mt-1 block">{{ order.payment_terms || "Standard" }}</strong>
          </div>
        </div>

        <EmptyState
          v-if="!order.items?.length"
          title="No Line Items"
          message="This purchase order has no line items."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Purchase order line items">
          <table class="data-table">
            <thead>
              <tr>
                <th>Description</th>
                <th class="num-col">Quantity</th>
                <th class="num-col">Unit Price</th>
                <th class="num-col">Line Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in order.items" :key="item.id">
                <td><strong>{{ item.description }}</strong></td>
                <td class="num-col tabular-nums">{{ item.quantity }} {{ item.unit }}</td>
                <td class="num-col font-mono">{{ order.currency }} {{ Number(item.unit_price).toFixed(2) }}</td>
                <td class="num-col font-mono font-semibold">
                  {{ order.currency }} {{ Number(item.line_total).toFixed(2) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'delivery'">
        <EmptyState
          v-if="!deliveryPosition || !deliveryPosition.items.length"
          title="No Delivery Position"
          message="No line item delivery tracking is available for this order yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Order delivery position table">
          <table class="data-table">
            <thead>
              <tr>
                <th>Description</th>
                <th class="num-col">Ordered</th>
                <th class="num-col">Received</th>
                <th class="num-col">Accepted</th>
                <th class="num-col">Rejected</th>
                <th class="num-col">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="di in deliveryPosition.items" :key="di.po_item_id">
                <td><strong>{{ di.description }}</strong></td>
                <td class="num-col tabular-nums">{{ di.quantity_ordered }} {{ di.unit }}</td>
                <td class="num-col tabular-nums">{{ di.quantity_received }} {{ di.unit }}</td>
                <td class="num-col tabular-nums text-success-700 font-semibold">
                  {{ di.quantity_accepted }} {{ di.unit }}
                </td>
                <td class="num-col tabular-nums text-error-700 font-semibold">
                  {{ di.quantity_rejected }} {{ di.unit }}
                </td>
                <td class="num-col tabular-nums font-semibold">
                  {{ di.quantity_outstanding }} {{ di.unit }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'receipts'">
        <EmptyState
          v-if="receipts.length === 0"
          title="No Goods Receipts"
          message="No deliveries have been received for this purchase order yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Order goods receipts">
          <table class="data-table">
            <thead>
              <tr>
                <th>Receipt #</th>
                <th>Type</th>
                <th>Received Date</th>
                <th>Inspection</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="grn in receipts"
                :key="grn.id"
                class="cursor-pointer"
                @click="handleRowClick($event, () => openReceiptDetail(grn))"
              >
                <td class="code-cell">
                  <button
                    type="button"
                    class="bg-transparent border-0 p-0 font-mono font-bold text-primary hover:underline cursor-pointer text-left"
                    @click="openReceiptDetail(grn)"
                  >
                    {{ grn.receipt_number }}
                  </button>
                </td>
                <td class="uppercase">{{ grn.receipt_type }}</td>
                <td class="tabular-nums">{{ grn.received_date }}</td>
                <td>
                  <StatusBadge :status="grn.is_fully_inspected ? (grn.has_rejections ? 'partial' : 'inspected') : 'pending_inspection'" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <RecordGoodsReceiptModal
      :show="showReceiptModal"
      :order="order"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showReceiptModal = false"
      @submit="handleReceiptSubmit"
    />

    <ModalDialog
      :show="showCancelModal"
      title="Cancel Purchase Order"
      max-width="460px"
      :error-message="errorMessage"
      @close="showCancelModal = false"
    >
      <form @submit.prevent="confirmCancel" class="modal-form">
        <div class="form-group">
          <label class="form-label" for="po-cancel-reason">Cancellation Reason *</label>
          <textarea
            id="po-cancel-reason"
            v-model="cancelReason"
            class="form-textarea"
            :class="{ 'border-error!': fieldErrors?.reason || fieldErrors?.cancellation_reason }"
            rows="3"
            required
            placeholder="Explain why this purchase order is being cancelled..."
            :disabled="isLoading"
          />
          <FormFieldError :error="fieldErrors?.reason || fieldErrors?.cancellation_reason" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" :disabled="isLoading" @click="showCancelModal = false">
            Back
          </button>
          <button
            type="submit"
            class="btn btn-danger"
            :disabled="isLoading || !cancelReason.trim()"
          >
            {{ isLoading ? "Cancelling..." : "Cancel Order" }}
          </button>
        </div>
      </form>
    </ModalDialog>

    <ModalDialog
      :show="showCloseModal"
      title="Close Purchase Order"
      max-width="440px"
      :error-message="errorMessage"
      @close="showCloseModal = false"
    >
      <p class="text-sm text-toned leading-relaxed">
        Mark <strong>{{ order?.order_number }}</strong> as closed? No further deliveries can be
        recorded once closed.
      </p>
      <template #footer>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isLoading"
          @click="showCloseModal = false"
        >
          Back
        </button>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="isLoading"
          @click="confirmClose"
        >
          {{ isLoading ? "Closing..." : "Close Order" }}
        </button>
      </template>
    </ModalDialog>

    <GoodsReceiptDetailModal
      :show="showReceiptDetailModal"
      :grn="selectedReceiptDetail"
      :hide-order-link="true"
      @close="showReceiptDetailModal = false"
    />

    <CreatePurchaseOrderModal
      :show="showEditModal"
      :order="order"
      :vendors="vendorOptionsList"
      :requisitions="[]"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @submit="handleSaveDraft"
    />
  </PageShell>
</template>
