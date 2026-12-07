<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { useProcurement } from "@/composables/useProcurement";
import { usePermissions } from "@/composables/usePermissions";
import RequisitionsTab from "@/components/procurement/tabs/RequisitionsTab.vue";
import PurchaseOrdersTab from "@/components/procurement/tabs/PurchaseOrdersTab.vue";
import GoodsReceiptsTab from "@/components/procurement/tabs/GoodsReceiptsTab.vue";
import VendorsTab from "@/components/procurement/tabs/VendorsTab.vue";
import CreateRequisitionModal from "@/components/procurement/modals/CreateRequisitionModal.vue";
import CreatePurchaseOrderModal from "@/components/procurement/modals/CreatePurchaseOrderModal.vue";
import RecordGoodsReceiptModal from "@/components/procurement/modals/RecordGoodsReceiptModal.vue";
import InspectGoodsReceiptModal from "@/components/procurement/modals/InspectGoodsReceiptModal.vue";
import CreateVendorModal from "@/components/procurement/CreateVendorModal.vue";
import type { GoodsReceiptNote, PurchaseOrder } from "@/types/procurement";

type Section = "requisitions" | "orders" | "receipts" | "vendors";

const props = withDefaults(
  defineProps<{
    section?: Section;
  }>(),
  {
    section: "requisitions",
  }
);

const sectionMeta: Record<Section, { title: string; subtitle: string }> = {
  requisitions: {
    title: "Requisitions",
    subtitle: "Purchase requests and authorization pipeline.",
  },
  orders: {
    title: "Orders",
    subtitle: "Issued purchase orders and vendor commitments.",
  },
  receipts: {
    title: "Receipts",
    subtitle: "Goods receipt notes and physical quality inspections.",
  },
  vendors: {
    title: "Vendors",
    subtitle: "Directory of verified commercial suppliers.",
  },
};

const currentMeta = computed(() => sectionMeta[props.section]);

const router = useRouter();

const {
  vendors,
  requisitions,
  orders,
  goodsReceipts,
  selectedRequisition,
  selectedOrder,
  selectedGrn,
  isLoading,
  errorMessage,
  successMessage,
  createVendor,
  createRequisition,
  submitRequisition,
  approveRequisition,
  createOrder,
  issueOrder,
  cancelOrder,
  createGoodsReceipt,
  inspectGoodsReceipt,
  clearMessages,
} = useProcurement();

const { can } = usePermissions();

const pendingRequisitions = computed(() =>
  requisitions.value.filter((r) => r.authorization_status === "submitted")
);
const uninspectedReceipts = computed(() =>
  goodsReceipts.value.filter((g) => !g.is_fully_inspected)
);

const isCreatingRequisition = ref(false);
const isCreatingOrder = ref(false);
const isRecordingReceipt = ref(false);
const orderForReceipt = ref<PurchaseOrder | null>(null);
const isInspectingReceipt = ref(false);
const isCreatingVendor = ref(false);

function onReceiveDelivery(order: PurchaseOrder) {
  orderForReceipt.value = order;
  isRecordingReceipt.value = true;
  router.push("/procurement/receipts");
}

function onInspectGrn(grn: GoodsReceiptNote) {
  selectedGrn.value = grn;
  isInspectingReceipt.value = true;
}

async function handleRequisitionSubmit(payload: unknown) {
  try {
    await createRequisition(payload);
    isCreatingRequisition.value = false;
  } catch {
    // handled by composable
  }
}

async function handleOrderSubmit(payload: unknown) {
  try {
    await createOrder(payload);
    isCreatingOrder.value = false;
  } catch {
    // handled by composable
  }
}

async function handleReceiptSubmit(payload: unknown) {
  try {
    await createGoodsReceipt(payload);
    isRecordingReceipt.value = false;
  } catch {
    // handled by composable
  }
}

async function handleInspectionSubmit(payload: {
  grnId: string;
  inspections: Array<{
    grn_item_id: string;
    quantity_accepted: number;
    quantity_rejected: number;
    rejection_reason?: string;
  }>;
}) {
  try {
    await inspectGoodsReceipt(payload.grnId, { inspections: payload.inspections });
    isInspectingReceipt.value = false;
  } catch {
    // handled by composable
  }
}

async function handleVendorSubmit(payload: unknown) {
  try {
    await createVendor(payload);
    isCreatingVendor.value = false;
  } catch {
    // handled by composable
  }
}
</script>

<template>
  <div class="page-container">
    <header class="page-header items-center">
      <div>
        <h1 class="page-title">{{ currentMeta.title }}</h1>
        <p class="page-subtitle">{{ currentMeta.subtitle }}</p>
      </div>
      <div class="flex items-center gap-2.5 flex-wrap">
        <router-link
          v-if="pendingRequisitions.length > 0 && section !== 'requisitions'"
          to="/procurement"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-50 border border-error-200 text-error-800 text-xs font-semibold no-underline"
        >
          <span>{{ pendingRequisitions.length }} awaiting approval</span>
        </router-link>
        <router-link
          v-if="uninspectedReceipts.length > 0 && section !== 'receipts'"
          to="/procurement/receipts"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-50 border border-warning-200 text-warning-800 text-xs font-semibold no-underline"
        >
          <span>{{ uninspectedReceipts.length }} pending inspection</span>
        </router-link>
        <button
          v-if="
            (section === 'requisitions' && can('procurement:create_requisition')) ||
            (section === 'orders' && can('procurement:create_order')) ||
            (section === 'vendors' && can('procurement:create_vendor'))
          "
          type="button"
          class="btn btn-primary"
          @click="
            section === 'requisitions'
              ? (isCreatingRequisition = true)
              : section === 'orders'
              ? (isCreatingOrder = true)
              : (isCreatingVendor = true)
          "
        >
          {{
            section === "requisitions"
              ? "+ Raise Requisition"
              : section === "orders"
              ? "+ Issue PO"
              : "+ Register Vendor"
          }}
        </button>
      </div>
    </header>

    <div v-if="errorMessage" class="alert alert-error" role="alert">
      <span>⚠️</span>
      <div class="flex-1">{{ errorMessage }}</div>
      <button type="button" class="alert-close" @click="clearMessages">✕</button>
    </div>
    <div v-if="successMessage" class="alert alert-success" role="status">
      <span>✅</span>
      <div class="flex-1">{{ successMessage }}</div>
      <button type="button" class="alert-close" @click="clearMessages">✕</button>
    </div>

    <RequisitionsTab
      v-if="section === 'requisitions'"
      :requisitions="requisitions"
      :selected-requisition="selectedRequisition"
      :selected-fulfillment="null"
      @create-requisition="isCreatingRequisition = true"
      @view-requisition="() => {}"
      @submit-requisition="submitRequisition"
      @approve-requisition="approveRequisition"
      @close-detail="selectedRequisition = null"
    />

    <PurchaseOrdersTab
      v-else-if="section === 'orders'"
      :purchase-orders="orders"
      :selected-order="selectedOrder"
      @create-order="isCreatingOrder = true"
      @view-order="() => {}"
      @issue-order="issueOrder"
      @receive-delivery="onReceiveDelivery"
      @close-order="cancelOrder($event, 'Closed by user')"
      @close-detail="selectedOrder = null"
    />

    <GoodsReceiptsTab
      v-else-if="section === 'receipts'"
      :goods-receipts="goodsReceipts"
      @inspect-grn="onInspectGrn"
    />

    <VendorsTab
      v-else-if="section === 'vendors'"
      :vendors="vendors"
      @create-vendor="isCreatingVendor = true"
    />

    <CreateRequisitionModal
      :show="isCreatingRequisition"
      :is-loading="isLoading"
      @close="isCreatingRequisition = false"
      @submit="handleRequisitionSubmit"
    />

    <CreatePurchaseOrderModal
      :show="isCreatingOrder"
      :vendors="vendors"
      :requisitions="requisitions"
      :is-loading="isLoading"
      @close="isCreatingOrder = false"
      @submit="handleOrderSubmit"
    />

    <RecordGoodsReceiptModal
      :show="isRecordingReceipt"
      :order="orderForReceipt"
      :is-loading="isLoading"
      @close="isRecordingReceipt = false"
      @submit="handleReceiptSubmit"
    />

    <InspectGoodsReceiptModal
      :show="isInspectingReceipt"
      :grn="selectedGrn"
      :is-loading="isLoading"
      @close="isInspectingReceipt = false"
      @submit="handleInspectionSubmit"
    />

    <CreateVendorModal
      :show="isCreatingVendor"
      :is-loading="isLoading"
      @close="isCreatingVendor = false"
      @submit="handleVendorSubmit"
    />
  </div>
</template>
