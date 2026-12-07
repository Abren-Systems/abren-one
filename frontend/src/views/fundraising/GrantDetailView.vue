<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { ArrowLeft } from "lucide-vue-next";
import { fundraisingApi } from "@/api/modules/fundraising";
import { usePermissions } from "@/composables/usePermissions";
import { useToastStore } from "@/stores/toast";
import type { Donation, Grant } from "@/types/fundraising";
import PageShell from "@/components/common/PageShell.vue";
import DetailTabs, { type DetailTabItem } from "@/components/common/DetailTabs.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";

const route = useRoute();
const toastStore = useToastStore();
const { can } = usePermissions();

const grantId = computed(() => String(route.params.id || ""));
const grant = ref<Grant | null>(null);
const donations = ref<Donation[]>([]);
const activeTab = ref("overview");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);
const showCloseConfirm = ref(false);

const tabs = computed<DetailTabItem[]>(() => [
  { id: "overview", label: "Overview" },
  { id: "donations", label: "Donations", count: donations.value.length },
]);

async function loadGrantDetail() {
  if (!grantId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const [grantRes, allDonations] = await Promise.all([
      fundraisingApi.getGrant(grantId.value),
      fundraisingApi.getDonations().catch(() => []),
    ]);
    grant.value = grantRes;
    donations.value = (Array.isArray(allDonations) ? allDonations : []).filter(
      (d) => d.grant_id === grantId.value
    );
  } catch (err: unknown) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to load grant details.";
  } finally {
    isLoading.value = false;
  }
}

async function handleAward() {
  if (!grant.value) return;
  isLoading.value = true;
  try {
    await fundraisingApi.awardGrant(grant.value.id);
    toastStore.success("Grant awarded successfully.");
    await loadGrantDetail();
  } catch (err: unknown) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to award grant.";
  } finally {
    isLoading.value = false;
  }
}

async function handleActivate() {
  if (!grant.value) return;
  isLoading.value = true;
  try {
    await fundraisingApi.activateGrant(grant.value.id);
    toastStore.success("Grant activated successfully.");
    await loadGrantDetail();
  } catch (err: unknown) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to activate grant.";
  } finally {
    isLoading.value = false;
  }
}

async function confirmClose() {
  if (!grant.value) return;
  isLoading.value = true;
  try {
    await fundraisingApi.closeGrant(grant.value.id);
    toastStore.success("Grant closed successfully.");
    showCloseConfirm.value = false;
    await loadGrantDetail();
  } catch (err: unknown) {
    errorMessage.value = err instanceof Error ? err.message : "Failed to close grant.";
  } finally {
    isLoading.value = false;
  }
}

watch(grantId, loadGrantDetail);
onMounted(loadGrantDetail);
</script>

<template>
  <PageShell
    :title="grant?.title || 'Grant Details'"
    :subtitle="grant ? `${grant.donor_name} · Ref ${grant.reference_code}` : 'Funding agreement profile'"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!grant"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <StatusBadge v-if="grant" :status="grant.status" />
    </template>

    <template #actions>
      <router-link to="/fundraising/grants" class="btn btn-secondary btn-sm no-underline">
        <ArrowLeft :size="14" aria-hidden="true" />
        <span>Back to Grants</span>
      </router-link>
      <button
        v-if="grant?.status === 'proposed' && can('fundraising:create_grant')"
        type="button"
        class="btn btn-primary btn-sm"
        :disabled="isLoading"
        @click="handleAward"
      >
        Award Grant
      </button>
      <button
        v-else-if="grant?.status === 'awarded' && can('fundraising:create_grant')"
        type="button"
        class="btn btn-primary btn-sm"
        :disabled="isLoading"
        @click="handleActivate"
      >
        Activate Grant
      </button>
      <button
        v-if="grant && (grant.status === 'active' || grant.status === 'awarded') && can('fundraising:create_grant')"
        type="button"
        class="btn btn-danger btn-sm"
        :disabled="isLoading"
        @click="showCloseConfirm = true"
      >
        Close Grant
      </button>
    </template>

    <div v-if="grant" class="flex flex-col gap-5">
      <DetailTabs v-model="activeTab" :tabs="tabs" aria-label="Grant detail views" />

      <div v-if="activeTab === 'overview'" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="card p-4">
          <span class="text-xs font-semibold uppercase tracking-wider text-muted block">Total Commitment</span>
          <strong class="text-xl font-bold font-mono text-highlighted mt-1.5 block tabular-nums">
            {{ grant.total_amount }} {{ grant.currency }}
          </strong>
        </div>
        <div class="card p-4">
          <span class="text-xs font-semibold uppercase tracking-wider text-muted block">Donor</span>
          <strong class="text-base font-semibold text-highlighted mt-1.5 block">{{ grant.donor_name }}</strong>
        </div>
        <div class="card p-4">
          <span class="text-xs font-semibold uppercase tracking-wider text-muted block">Reference Code</span>
          <strong class="text-base font-mono text-highlighted mt-1.5 block">{{ grant.reference_code }}</strong>
        </div>
        <div class="card p-4">
          <span class="text-xs font-semibold uppercase tracking-wider text-muted block">Grant Window</span>
          <strong class="text-sm font-medium text-highlighted mt-1.5 block tabular-nums">
            {{ grant.start_date }} to {{ grant.end_date }}
          </strong>
        </div>
      </div>

      <div v-else-if="activeTab === 'donations'">
        <EmptyState
          v-if="donations.length === 0"
          title="No Grant Donations"
          message="No incoming donations have been recorded against this grant agreement yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Grant donations">
          <table class="data-table">
            <thead>
              <tr>
                <th>Donor</th>
                <th class="num-col">Amount</th>
                <th>Payment Method</th>
                <th>Reference</th>
                <th>Received Date</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in donations" :key="d.id">
                <td><strong>{{ d.donor_name }}</strong></td>
                <td class="num-col font-mono font-semibold">{{ d.amount }} {{ d.currency }}</td>
                <td class="capitalize">{{ d.payment_method.replace("_", " ") }}</td>
                <td class="code-cell">{{ d.reference || "—" }}</td>
                <td class="tabular-nums">{{ new Date(d.received_at).toLocaleDateString() }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <ModalDialog
      :show="showCloseConfirm"
      title="Close Grant"
      max-width="440px"
      @close="showCloseConfirm = false"
    >
      <p class="text-sm text-toned leading-relaxed">
        Are you sure you want to close this grant? Closed grants stop accepting new disbursements.
      </p>
      <template #footer>
        <button type="button" class="btn btn-secondary" :disabled="isLoading" @click="showCloseConfirm = false">
          Cancel
        </button>
        <button type="button" class="btn btn-danger" :disabled="isLoading" @click="confirmClose">
          {{ isLoading ? "Closing..." : "Close Grant" }}
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
