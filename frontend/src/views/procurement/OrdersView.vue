<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { procurementApi } from "@/api/modules/procurement";
import { useProcurement } from "@/composables/useProcurement";
import type { PurchaseOrder } from "@/types/procurement";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import PurchaseOrdersTable from "@/components/procurement/PurchaseOrdersTable.vue";
import CreatePurchaseOrderModal from "@/components/procurement/modals/CreatePurchaseOrderModal.vue";
import RecordGoodsReceiptModal from "@/components/procurement/modals/RecordGoodsReceiptModal.vue";

const router = useRouter();

const {
  vendors,
  requisitions,
  orders,
  selectedOrder,
  isLoading,
  errorMessage,
  successMessage,
  createOrder,
  issueOrder,
  cancelOrder,
  createGoodsReceipt,
  clearMessages,
} = useProcurement("orders");

const isCreating = ref(false);
const isRecordingReceipt = ref(false);
const orderForReceipt = ref<PurchaseOrder | null>(null);
const orderPendingCancelId = ref<string | null>(null);
const cancelReason = ref("");

async function onViewOrder(id: string) {
  try {
    selectedOrder.value = await procurementApi.getOrder(id);
  } catch {
    selectedOrder.value = orders.value.find((o) => o.id === id) ?? null;
  }
}

function onReceiveDelivery(order: PurchaseOrder) {
  orderForReceipt.value = order;
  isRecordingReceipt.value = true;
}

function openCancelModal(orderId: string) {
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

async function handleOrderSubmit(payload: unknown) {
  try {
    await createOrder(payload);
    isCreating.value = false;
  } catch {
    // Handled by composable
  }
}

async function handleReceiptSubmit(payload: unknown) {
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
    :is-empty="orders.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <PurchaseOrdersTable
      :purchase-orders="orders"
      :selected-order="selectedOrder"
      @create-order="isCreating = true"
      @view-order="onViewOrder"
      @issue-order="issueOrder"
      @receive-delivery="onReceiveDelivery"
      @close-order="openCancelModal"
      @close-detail="selectedOrder = null"
    />

    <CreatePurchaseOrderModal
      :show="isCreating"
      :vendors="vendors"
      :requisitions="requisitions"
      :is-loading="isLoading"
      @close="isCreating = false"
      @submit="handleOrderSubmit"
    />

    <RecordGoodsReceiptModal
      :show="isRecordingReceipt"
      :order="orderForReceipt"
      :is-loading="isLoading"
      @close="isRecordingReceipt = false"
      @submit="handleReceiptSubmit"
    />

    <ModalDialog
      :show="!!orderPendingCancelId"
      title="Cancel Purchase Order"
      max-width="460px"
      @close="orderPendingCancelId = null"
    >
      <form @submit.prevent="confirmCancelOrder" class="modal-form">
        <div class="form-group">
          <label class="form-label" for="po-list-cancel-reason">Cancellation Reason *</label>
          <textarea
            id="po-list-cancel-reason"
            v-model="cancelReason"
            class="form-textarea"
            rows="3"
            required
            placeholder="Enter the reason for cancelling this purchase order..."
            :disabled="isLoading"
          />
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
  </PageShell>
</template>
