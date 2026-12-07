<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowLeft } from "lucide-vue-next";
import { procurementApi } from "@/api/modules/procurement";
import { usePermissions } from "@/composables/usePermissions";
import { useToastStore } from "@/stores/toast";
import type { GoodsReceiptNote, PurchaseOrder } from "@/types/procurement";
import PageShell from "@/components/common/PageShell.vue";
import DetailTabs, { type DetailTabItem } from "@/components/common/DetailTabs.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import RecordGoodsReceiptModal from "@/components/procurement/modals/RecordGoodsReceiptModal.vue";

const route = useRoute();
const router = useRouter();
const toastStore = useToastStore();
const { can } = usePermissions();

const orderId = computed(() => String(route.params.id || ""));
const order = ref<PurchaseOrder | null>(null);
const receipts = ref<GoodsReceiptNote[]>([]);
const activeTab = ref("items");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);

const showReceiptModal = ref(false);
const showCancelModal = ref(false);
const cancelReason = ref("");

const tabs = computed<DetailTabItem[]>(() => [
  { id: "items", label: "Overview & Items", count: order.value?.items?.length || 0 },
  { id: "receipts", label: "Goods Receipts", count: receipts.value.length },
]);

async function loadOrderDetail() {
  if (!orderId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const [orderRes, receiptRes] = await Promise.all([
      procurementApi.getOrder(orderId.value),
      procurementApi.getGoodsReceipts({ purchase_order_id: orderId.value }).catch(() => []),
    ]);
    order.value = orderRes;
    receipts.value = Array.isArray(receiptRes) ? receiptRes : [];
  } catch (err: unknown) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to load purchase order.";
  } finally {
    isLoading.value = false;
  }
}

async function handleIssue() {
  if (!order.value) return;
  isLoading.value = true;
  try {
    await procurementApi.issueOrder(order.value.id);
    toastStore.success("Purchase Order issued to vendor.");
    await loadOrderDetail();
  } catch (err: unknown) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to issue purchase order.";
  } finally {
    isLoading.value = false;
  }
}

async function confirmCancel() {
  if (!order.value || !cancelReason.value.trim()) return;
  isLoading.value = true;
  try {
    await procurementApi.cancelOrder(order.value.id, cancelReason.value.trim());
    toastStore.success("Purchase Order cancelled.");
    showCancelModal.value = false;
    cancelReason.value = "";
    await loadOrderDetail();
  } catch (err: unknown) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to cancel purchase order.";
  } finally {
    isLoading.value = false;
  }
}

async function handleReceiptSubmit(payload: unknown) {
  isLoading.value = true;
  try {
    await procurementApi.createGoodsReceipt(payload);
    toastStore.success("Goods Receipt recorded.");
    showReceiptModal.value = false;
    router.push("/procurement/receipts");
  } catch (err: unknown) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to record goods receipt.";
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
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!order"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <StatusBadge v-if="order" :status="order.status" />
    </template>

    <template #actions>
      <router-link to="/procurement/orders" class="btn btn-secondary btn-sm no-underline">
        <ArrowLeft :size="14" aria-hidden="true" />
        <span>Back to Orders</span>
      </router-link>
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
        @click="showReceiptModal = true"
      >
        Receive Delivery
      </button>
      <button
        v-if="order && (order.status === 'draft' || order.status === 'issued') && can('procurement:cancel_order')"
        type="button"
        class="btn btn-danger btn-sm"
        @click="showCancelModal = true"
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
              <tr v-for="grn in receipts" :key="grn.id">
                <td class="code-cell">{{ grn.receipt_number }}</td>
                <td class="uppercase">{{ grn.receipt_type }}</td>
                <td class="tabular-nums">{{ grn.received_date }}</td>
                <td>
                  <StatusBadge :status="grn.is_fully_inspected ? 'inspected' : 'pending'" />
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
      @close="showReceiptModal = false"
      @submit="handleReceiptSubmit"
    />

    <ModalDialog
      :show="showCancelModal"
      title="Cancel Purchase Order"
      max-width="460px"
      @close="showCancelModal = false"
    >
      <form @submit.prevent="confirmCancel" class="modal-form">
        <div class="form-group">
          <label class="form-label" for="po-cancel-reason">Cancellation Reason *</label>
          <textarea
            id="po-cancel-reason"
            v-model="cancelReason"
            class="form-textarea"
            rows="3"
            required
            placeholder="Explain why this purchase order is being cancelled..."
            :disabled="isLoading"
          />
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
  </PageShell>
</template>
