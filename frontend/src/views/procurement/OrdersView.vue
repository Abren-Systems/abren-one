<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { procurementApi } from "@/api/modules/procurement";
import { useProcurement } from "@/composables/useProcurement";
import type { PurchaseOrder } from "@/types/procurement";
import PageShell from "@/components/common/PageShell.vue";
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
      @close-order="cancelOrder($event, 'Closed by user')"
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
  </PageShell>
</template>
