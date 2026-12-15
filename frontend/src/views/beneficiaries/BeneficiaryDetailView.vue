<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { MapPin, Pencil, Phone, Plus } from "@lucide/vue";
import { parseApiError } from "@/api/client";
import { beneficiariesApi } from "@/api/modules/beneficiaries";
import { usePermissions } from "@/composables/usePermissions";
import { useToastStore } from "@/stores/toast";
import type {
  Beneficiary,
  RecordDeliveryPayload,
  ServiceDelivery,
  UpdateBeneficiaryPayload,
} from "@/types/beneficiary";
import PageShell from "@/components/common/PageShell.vue";
import DetailTabs, { type DetailTabItem } from "@/components/common/DetailTabs.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";
import RecordDeliveryModal from "@/components/beneficiaries/modals/RecordDeliveryModal.vue";
import EditBeneficiaryModal from "@/components/beneficiaries/modals/EditBeneficiaryModal.vue";

const route = useRoute();
const toastStore = useToastStore();
const { can } = usePermissions();

const beneficiaryId = computed(() => String(route.params.id || ""));
const beneficiary = ref<Beneficiary | null>(null);
const deliveries = ref<ServiceDelivery[]>([]);
const activeTab = ref("overview");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const fieldErrors = ref<Record<string, string>>({});
const showRecordModal = ref(false);
const showEditModal = ref(false);

const tabs = computed<DetailTabItem[]>(() => [
  { id: "overview", label: "Overview" },
  { id: "deliveries", label: "Deliveries", count: deliveries.value.length },
]);

async function loadBeneficiaryDetail() {
  if (!beneficiaryId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const [benRes, delRes] = await Promise.all([
      beneficiariesApi.getBeneficiary(beneficiaryId.value),
      beneficiariesApi
        .getDeliveries({ beneficiary_id: beneficiaryId.value, limit: 500 })
        .catch(() => null),
    ]);
    beneficiary.value = benRes;
    deliveries.value = Array.isArray(delRes?.results) ? delRes.results : [];
  } catch (err: unknown) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to load beneficiary profile.";
  } finally {
    isLoading.value = false;
  }
}

async function handleRecordDelivery(payload: RecordDeliveryPayload) {
  isLoading.value = true;
  errorMessage.value = null;
  fieldErrors.value = {};
  try {
    await beneficiariesApi.recordDelivery(payload);
    toastStore.success("Service delivery recorded successfully.");
    showRecordModal.value = false;
    await loadBeneficiaryDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to record delivery.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

function openRecordModal() {
  errorMessage.value = null;
  fieldErrors.value = {};
  showRecordModal.value = true;
}

function openEditModal() {
  errorMessage.value = null;
  fieldErrors.value = {};
  showEditModal.value = true;
}

async function handleSaveEdit(id: string, payload: UpdateBeneficiaryPayload) {
  isLoading.value = true;
  errorMessage.value = null;
  fieldErrors.value = {};
  try {
    await beneficiariesApi.updateBeneficiary(id, payload);
    toastStore.success("Beneficiary profile updated successfully.");
    showEditModal.value = false;
    await loadBeneficiaryDetail();
  } catch (err: unknown) {
    const parsed = parseApiError(err, "Failed to update beneficiary.");
    errorMessage.value = parsed.message;
    fieldErrors.value = parsed.fieldErrors;
  } finally {
    isLoading.value = false;
  }
}

watch(beneficiaryId, loadBeneficiaryDetail);
onMounted(loadBeneficiaryDetail);
</script>

<template>
  <PageShell
    :title="beneficiary?.display_name || 'Beneficiary Profile'"
    :subtitle="beneficiary ? `ID: ${beneficiary.identification_number || 'Unassigned'} · ${beneficiary.beneficiary_type}` : 'Recipient profile'"
    :back-to="{ label: 'Back to Profiles', to: '/beneficiaries' }"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!beneficiary"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <StatusBadge v-if="beneficiary" :status="beneficiary.status" />
      <span
        v-if="beneficiary"
        class="inline-flex px-2.5 py-0.5 rounded-full border border-default bg-muted text-toned text-xs font-semibold uppercase"
      >
        {{ beneficiary.vulnerability_level }}
      </span>
    </template>

    <template #actions>
      <div v-if="beneficiary" class="flex items-center gap-2">
        <button
          v-if="can('beneficiaries:register')"
          type="button"
          class="btn btn-secondary btn-sm"
          @click="openEditModal"
        >
          <Pencil :size="14" aria-hidden="true" />
          <span>Edit Profile</span>
        </button>
        <button
          v-if="can('beneficiaries:record_delivery')"
          type="button"
          class="btn btn-primary btn-sm"
          @click="openRecordModal"
        >
          <Plus :size="14" aria-hidden="true" />
          <span>Record Delivery</span>
        </button>
      </div>
    </template>

    <div v-if="beneficiary" class="flex flex-col gap-5">
      <DetailTabs v-model="activeTab" :tabs="tabs" aria-label="Beneficiary profile sections" />

      <div v-if="activeTab === 'overview'" class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div class="card flex flex-col gap-3">
          <h2 class="text-base font-semibold text-highlighted">Profile Details</h2>
          <dl class="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt class="text-xs text-muted">Category</dt>
              <dd class="font-medium text-highlighted capitalize">{{ beneficiary.beneficiary_type }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Identification #</dt>
              <dd class="code-cell">{{ beneficiary.identification_number || "—" }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Vulnerability</dt>
              <dd class="font-medium text-highlighted capitalize">{{ beneficiary.vulnerability_level }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Total Deliveries</dt>
              <dd class="font-semibold text-highlighted tabular-nums">{{ deliveries.length }}</dd>
            </div>
            <div class="col-span-2">
              <dt class="text-xs text-muted">Case Notes</dt>
              <dd class="text-highlighted">{{ beneficiary.notes || "No notes recorded" }}</dd>
            </div>
          </dl>
        </div>

        <div class="card flex flex-col gap-3">
          <h2 class="text-base font-semibold text-highlighted">Contact & Location</h2>
          <dl class="flex flex-col gap-3 text-sm">
            <div class="flex items-center gap-2.5">
              <Phone :size="15" class="text-muted shrink-0" aria-hidden="true" />
              <span class="text-highlighted">{{ beneficiary.contact_phone || "No phone recorded" }}</span>
            </div>
            <div class="flex items-center gap-2.5">
              <MapPin :size="15" class="text-muted shrink-0" aria-hidden="true" />
              <span class="text-highlighted">{{ beneficiary.contact_address || "No address recorded" }}</span>
            </div>
          </dl>
        </div>
      </div>

      <div v-else-if="activeTab === 'deliveries'">
        <EmptyState
          v-if="deliveries.length === 0"
          title="No Deliveries Recorded"
          message="No service deliveries or aid distributions have been logged for this recipient yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Beneficiary deliveries">
          <table class="data-table">
            <thead>
              <tr>
                <th>Service Type</th>
                <th class="num-col">Quantity</th>
                <th>Delivery Date</th>
                <th>Status</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in deliveries" :key="d.id">
                <td class="capitalize font-medium">{{ d.service_type.replace("_", " ") }}</td>
                <td class="num-col font-mono font-semibold">{{ d.quantity }} {{ d.unit }}</td>
                <td class="tabular-nums">{{ d.delivery_date }}</td>
                <td><StatusBadge :status="d.status" /></td>
                <td class="text-muted">{{ d.notes || "—" }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <RecordDeliveryModal
      v-if="beneficiary"
      :open="showRecordModal"
      :beneficiaries="[beneficiary]"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showRecordModal = false"
      @create="handleRecordDelivery"
    />

    <EditBeneficiaryModal
      :open="showEditModal"
      :beneficiary="beneficiary"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showEditModal = false"
      @save="handleSaveEdit"
    />
  </PageShell>
</template>
