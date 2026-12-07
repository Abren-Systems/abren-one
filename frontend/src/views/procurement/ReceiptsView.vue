<script setup lang="ts">
import { computed, ref } from "vue";
import { procurementApi } from "@/api/modules/procurement";
import { useProcurement } from "@/composables/useProcurement";
import type { GoodsReceiptNote } from "@/types/procurement";
import PageShell from "@/components/common/PageShell.vue";
import GoodsReceiptsTable from "@/components/procurement/GoodsReceiptsTable.vue";
import InspectGoodsReceiptModal from "@/components/procurement/modals/InspectGoodsReceiptModal.vue";
import GoodsReceiptDetailModal from "@/components/procurement/modals/GoodsReceiptDetailModal.vue";

const {
  goodsReceipts,
  goodsReceiptsLoaded,
  goodsReceiptsPagination,
  selectedGrn,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  inspectGoodsReceipt,
  clearMessages,
} = useProcurement("receipts");

const uninspectedCount = computed(
  () => goodsReceipts.value.filter((g) => !g.is_fully_inspected).length
);

const isViewingDetail = ref(false);
const isInspecting = ref(false);

async function loadGrnDetail(grn: GoodsReceiptNote): Promise<GoodsReceiptNote> {
  try {
    return await procurementApi.getGoodsReceipt(grn.id);
  } catch {
    return grn;
  }
}

async function onViewGrn(grn: GoodsReceiptNote) {
  selectedGrn.value = await loadGrnDetail(grn);
  isViewingDetail.value = true;
}

async function onInspectGrn(grn: GoodsReceiptNote) {
  clearMessages();
  isViewingDetail.value = false;
  selectedGrn.value = grn.items?.length ? grn : await loadGrnDetail(grn);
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
    :is-empty="!goodsReceiptsLoaded && goodsReceipts.length === 0"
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

    <GoodsReceiptsTable
      :goods-receipts="goodsReceipts"
      :page="goodsReceiptsPagination.page"
      :page-size="goodsReceiptsPagination.pageSize"
      :total-items="goodsReceiptsPagination.totalItems"
      :is-loading="isLoading"
      @update:page="goodsReceiptsPagination.setPage"
      @update:page-size="goodsReceiptsPagination.setPageSize"
      @filters-change="goodsReceiptsPagination.setFilters"
      @initial-filters="goodsReceiptsPagination.initFilters"
      @view-grn="onViewGrn"
      @inspect-grn="onInspectGrn"
    />

    <GoodsReceiptDetailModal
      :show="isViewingDetail"
      :grn="selectedGrn"
      @close="isViewingDetail = false"
      @inspect="onInspectGrn"
    />

    <InspectGoodsReceiptModal
      :show="isInspecting"
      :grn="selectedGrn"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="isInspecting = false"
      @submit="handleInspectionSubmit"
    />
  </PageShell>
</template>
