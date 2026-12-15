<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { parseApiError } from "@/api/client";
import { procurementApi } from "@/api/modules/procurement";
import { useProcurement } from "@/composables/useProcurement";
import type {
  CreatePurchaseOrderPayload,
  PurchaseOrder,
  RecordGoodsReceiptPayload,
  UpdateDraftPurchaseOrderPayload,
} from "@/types/procurement";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import FormFieldError from "@/components/common/FormFieldError.vue";
import PurchaseOrdersTable from "@/components/procurement/PurchaseOrdersTable.vue";
import CreatePurchaseOrderModal from "@/components/procurement/modals/CreatePurchaseOrderModal.vue";
import RecordGoodsReceiptModal from "@/components/procurement/modals/RecordGoodsReceiptModal.vue";

const router = useRouter();

const {
  vendors,
  requisitions,
  orders,
  ordersLoaded,
  ordersPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  createOrder,
  updateOrder,
  issueOrder,
  cancelOrder,
  closeOrder,
  createGoodsReceipt,
  clearMessages,
} = useProcurement("orders");

const showOrderModal = ref(false);
const editingOrder = ref<PurchaseOrder | null>(null);
const isRecordingReceipt = ref(false);
const orderForReceipt = ref<PurchaseOrder | null>(null);
const orderPendingCancelId = ref<string | null>(null);
const orderPendingCloseId = ref<string | null>(null);
const cancelReason = ref("");

function openCreateModal() {
  clearMessages();
  editingOrder.value = null;
  showOrderModal.value = true;
}

async function openEditModal(order: PurchaseOrder) {
  clearMessages();
  try {
    editingOrder.value = await procurementApi.getOrder(order.id);
    showOrderModal.value = true;
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load purchase order.").message;
  }
}

async function onReceiveDelivery(order: PurchaseOrder) {
  clearMessages();
  try {
    orderForReceipt.value = await procurementApi.getOrder(order.id);
    isRecordingReceipt.value = true;
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load purchase order.").message;
  }
}

function openCloseModal(orderId: string) {
  clearMessages();
  orderPendingCloseId.value = orderId;
}

function openCancelModal(orderId: string) {
  clearMessages();
  orderPendingCancelId.value = orderId;
  cancelReason.value = "";
}

async function confirmCancelOrder() {
  if (!orderPendingCancelId.value || !cancelReason.value.trim()) return;
  try {
    await cancelOrder(orderPendingCancelId.value, cancelReason.value.trim());
    orderPendingCancelId.value = null;
    cancelReason.value = "";
  } catch {
    // Handled by composable
  }
}

async function confirmCloseOrder() {
  if (!orderPendingCloseId.value) return;
  try {
    await closeOrder(orderPendingCloseId.value);
    orderPendingCloseId.value = null;
  } catch {
    // Handled by composable
  }
}

async function handleOrderSubmit(payload: UpdateDraftPurchaseOrderPayload) {
  try {
    if (editingOrder.value) {
      await updateOrder(editingOrder.value.id, payload);
    } else if (payload.vendor_id) {
      await createOrder(payload as CreatePurchaseOrderPayload);
    }
    showOrderModal.value = false;
    editingOrder.value = null;
  } catch {
    // Handled by composable
  }
}

async function handleReceiptSubmit(payload: RecordGoodsReceiptPayload) {
  try {
    await createGoodsReceipt(payload);
    isRecordingReceipt.value = false;
    router.push("/procurement/receipts");
  } catch {
    // Handled by composable
  }
}
</script>

<template>
  <PageShell
    title="Orders"
    subtitle="Issued purchase orders and vendor commitments."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!ordersLoaded && orders.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <PurchaseOrdersTable
      :purchase-orders="orders"
      :page="ordersPagination.page"
      :page-size="ordersPagination.pageSize"
      :total-items="ordersPagination.totalItems"
      :is-loading="isLoading"
      @update:page="ordersPagination.setPage"
      @update:page-size="ordersPagination.setPageSize"
      @filters-change="ordersPagination.setFilters"
      @initial-filters="ordersPagination.initFilters"
      @create-order="openCreateModal"
      @edit-order="openEditModal"
      @issue-order="issueOrder"
      @receive-delivery="onReceiveDelivery"
      @close-order="openCloseModal"
      @cancel-order="openCancelModal"
    />

    <CreatePurchaseOrderModal
      :show="showOrderModal"
      :order="editingOrder"
      :vendors="vendors"
      :requisitions="requisitions"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showOrderModal = false"
      @submit="handleOrderSubmit"
    />

    <RecordGoodsReceiptModal
      :show="isRecordingReceipt"
      :order="orderForReceipt"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="isRecordingReceipt = false"
      @submit="handleReceiptSubmit"
    />

    <ModalDialog
      :show="!!orderPendingCancelId"
      title="Cancel Purchase Order"
      max-width="460px"
      :error-message="errorMessage"
      @close="orderPendingCancelId = null"
    >
      <form @submit.prevent="confirmCancelOrder" class="modal-form">
        <div class="form-group">
          <label class="form-label" for="po-list-cancel-reason">Cancellation Reason *</label>
          <textarea
            id="po-list-cancel-reason"
            v-model="cancelReason"
            class="form-textarea"
            :class="{ 'border-error!': fieldErrors?.reason || fieldErrors?.cancellation_reason }"
            rows="3"
            required
            placeholder="Enter the reason for cancelling this purchase order..."
            :disabled="isLoading"
          />
          <FormFieldError :error="fieldErrors?.reason || fieldErrors?.cancellation_reason" />
        </div>
        <div class="modal-actions">
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="isLoading"
            @click="orderPendingCancelId = null"
          >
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
      :show="!!orderPendingCloseId"
      title="Close Purchase Order"
      max-width="440px"
      :error-message="errorMessage"
      @close="orderPendingCloseId = null"
    >
      <p class="text-sm text-toned leading-relaxed">
        Mark this purchase order as closed? No further deliveries can be recorded once closed.
      </p>
      <template #footer>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isLoading"
          @click="orderPendingCloseId = null"
        >
          Back
        </button>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="isLoading"
          @click="confirmCloseOrder"
        >
          {{ isLoading ? "Closing..." : "Close Order" }}
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
