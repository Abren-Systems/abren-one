<script setup lang="ts">
import { ref } from "vue";
import { parseApiError } from "@/api/client";
import { beneficiariesApi } from "@/api/modules/beneficiaries";
import { useBeneficiaries } from "@/composables/useBeneficiaries";
import type { RecordDeliveryPayload, ServiceDelivery } from "@/types/beneficiary";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import DeliveriesTable from "@/components/beneficiaries/DeliveriesTable.vue";
import RecordDeliveryModal from "@/components/beneficiaries/modals/RecordDeliveryModal.vue";

const {
  beneficiaries,
  deliveries,
  deliveriesLoaded,
  deliveriesPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  recordDelivery,
  clearMessages,
} = useBeneficiaries("deliveries");

const showRecordModal = ref(false);
const inspectedDelivery = ref<ServiceDelivery | null>(null);

function openRecordModal() {
  clearMessages();
  showRecordModal.value = true;
}

async function handleInspect(delivery: ServiceDelivery) {
  clearMessages();
  try {
    inspectedDelivery.value = await beneficiariesApi.getDelivery(delivery.id);
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load delivery record.").message;
  }
}

async function handleRecord(payload: RecordDeliveryPayload) {
  try {
    await recordDelivery(payload);
    showRecordModal.value = false;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Deliveries"
    subtitle="Aid distributions and direct service delivery events."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!deliveriesLoaded && deliveries.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <DeliveriesTable
      :deliveries="deliveries"
      :page="deliveriesPagination.page"
      :page-size="deliveriesPagination.pageSize"
      :total-items="deliveriesPagination.totalItems"
      :is-loading="isLoading"
      @update:page="deliveriesPagination.setPage"
      @update:page-size="deliveriesPagination.setPageSize"
      @filters-change="deliveriesPagination.setFilters"
      @initial-filters="deliveriesPagination.initFilters"
      @open-record-delivery="openRecordModal"
      @inspect-delivery="handleInspect"
    />

    <RecordDeliveryModal
      :open="showRecordModal"
      :beneficiaries="beneficiaries"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showRecordModal = false"
      @create="handleRecord"
    />

    <ModalDialog
      :show="Boolean(inspectedDelivery)"
      :title="inspectedDelivery ? `Delivery · ${inspectedDelivery.beneficiary_name}` : 'Service Delivery'"
      max-width="520px"
      @close="inspectedDelivery = null"
    >
      <dl v-if="inspectedDelivery" class="grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt class="text-xs text-muted">Service Type</dt>
          <dd class="font-medium capitalize text-highlighted mt-0.5">
            {{ inspectedDelivery.service_type.replace(/_/g, " ") }}
          </dd>
        </div>
        <div>
          <dt class="text-xs text-muted">Status</dt>
          <dd class="mt-0.5"><StatusBadge :status="inspectedDelivery.status" /></dd>
        </div>
        <div>
          <dt class="text-xs text-muted">Quantity</dt>
          <dd class="font-mono font-semibold text-highlighted mt-0.5">
            {{ inspectedDelivery.quantity }} {{ inspectedDelivery.unit }}
          </dd>
        </div>
        <div>
          <dt class="text-xs text-muted">Delivery Date</dt>
          <dd class="tabular-nums text-highlighted mt-0.5">
            {{ inspectedDelivery.delivery_date }}
          </dd>
        </div>
        <div class="col-span-2">
          <dt class="text-xs text-muted">Notes</dt>
          <dd class="text-toned mt-0.5">
            {{ inspectedDelivery.notes || "No delivery notes recorded." }}
          </dd>
        </div>
      </dl>
      <template #footer>
        <button type="button" class="btn btn-secondary" @click="inspectedDelivery = null">
          Close
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
