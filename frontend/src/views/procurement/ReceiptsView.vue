<script setup lang="ts">
import { computed, ref } from "vue";
import { useProcurement } from "@/composables/useProcurement";
import type { GoodsReceiptNote } from "@/types/procurement";
import PageShell from "@/components/common/PageShell.vue";
import GoodsReceiptsTable from "@/components/procurement/GoodsReceiptsTable.vue";
import InspectGoodsReceiptModal from "@/components/procurement/modals/InspectGoodsReceiptModal.vue";

const {
  goodsReceipts,
  selectedGrn,
  isLoading,
  errorMessage,
  successMessage,
  inspectGoodsReceipt,
  clearMessages,
} = useProcurement("receipts");

const uninspectedCount = computed(
  () => goodsReceipts.value.filter((g) => !g.is_fully_inspected).length
);

const isInspecting = ref(false);

function onInspectGrn(grn: GoodsReceiptNote) {
  selectedGrn.value = grn;
  isInspecting.value = true;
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
    isInspecting.value = false;
  } catch {
    // Handled by composable
  }
}
</script>

<template>
  <PageShell
    title="Receipts"
    subtitle="Goods receipt notes and physical quality inspections."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="goodsReceipts.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <template #title-badges>
      <span
        v-if="uninspectedCount > 0"
        class="inline-flex items-center px-2.5 py-0.5 rounded-full bg-warning-50 border border-warning-200 text-warning-800 text-xs font-semibold"
      >
        {{ uninspectedCount }} pending inspection
      </span>
    </template>

    <GoodsReceiptsTable :goods-receipts="goodsReceipts" @inspect-grn="onInspectGrn" />

    <InspectGoodsReceiptModal
      :show="isInspecting"
      :grn="selectedGrn"
      :is-loading="isLoading"
      @close="isInspecting = false"
      @submit="handleInspectionSubmit"
    />
  </PageShell>
</template>
