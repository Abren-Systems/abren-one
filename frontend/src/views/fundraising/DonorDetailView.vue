<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowUpRight, Building2, Mail, Phone } from "@lucide/vue";
import { parseApiError } from "@/api/client";
import { fundraisingApi } from "@/api/modules/fundraising";
import { handleRowClick } from "@/composables/useRowNavigation";
import type { Donation, Donor, Grant } from "@/types/fundraising";
import PageShell from "@/components/common/PageShell.vue";
import DetailTabs, { type DetailTabItem } from "@/components/common/DetailTabs.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import EmptyState from "@/components/common/EmptyState.vue";

const route = useRoute();
const router = useRouter();
const donorId = computed(() => String(route.params.id || ""));

const donor = ref<Donor | null>(null);
const grants = ref<Grant[]>([]);
const donations = ref<Donation[]>([]);
const activeTab = ref("overview");
const isLoading = ref(false);
const errorMessage = ref<string | null>(null);

const tabs = computed<DetailTabItem[]>(() => [
  { id: "overview", label: "Overview" },
  { id: "grants", label: "Grants", count: grants.value.length },
  { id: "donations", label: "Donations", count: donations.value.length },
]);

async function loadDonorDetail() {
  if (!donorId.value) return;
  isLoading.value = true;
  errorMessage.value = null;
  try {
    const [donorRes, grantsPage, donationsPage] = await Promise.all([
      fundraisingApi.getDonor(donorId.value),
      fundraisingApi.getGrants({ donor_id: donorId.value, limit: 500 }).catch(() => null),
      fundraisingApi.getDonations({ donor_id: donorId.value, limit: 500 }).catch(() => null),
    ]);
    donor.value = donorRes;
    grants.value = Array.isArray(grantsPage?.results) ? grantsPage.results : [];
    donations.value = Array.isArray(donationsPage?.results) ? donationsPage.results : [];
  } catch (err: unknown) {
    errorMessage.value = parseApiError(err, "Failed to load donor profile.").message;
  } finally {
    isLoading.value = false;
  }
}

watch(donorId, loadDonorDetail);
onMounted(loadDonorDetail);
</script>

<template>
  <PageShell
    :title="donor?.name || 'Donor Profile'"
    :subtitle="donor ? `${donor.donor_type} donor relationship record` : 'Donor relationship details'"
    :back-to="{ label: 'Back to Donors', to: '/fundraising' }"
    :error-message="errorMessage"
    :is-loading="isLoading"
    :is-empty="!donor"
    @dismiss-error="errorMessage = null"
  >
    <template #title-badges>
      <div v-if="donor" class="flex items-center gap-2 flex-wrap">
        <StatusBadge :status="donor.status || (donor.is_active ? 'active' : 'inactive')" />
        <span class="inline-flex px-2.5 py-0.5 rounded-full border border-default bg-muted text-toned text-xs font-semibold capitalize">
          {{ donor.donor_type }}
        </span>
      </div>
    </template>

    <div v-if="donor" class="flex flex-col gap-5">
      <DetailTabs v-model="activeTab" :tabs="tabs" aria-label="Donor detail sections" />

      <div v-if="activeTab === 'overview'" class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div class="card flex flex-col gap-3">
          <h2 class="text-base font-semibold text-highlighted">Contact Details</h2>
          <dl class="flex flex-col gap-3 text-sm">
            <div class="flex items-center gap-2.5">
              <Mail :size="15" class="text-muted shrink-0" aria-hidden="true" />
              <span class="text-highlighted">{{ donor.email || "No email on record" }}</span>
            </div>
            <div class="flex items-center gap-2.5">
              <Phone :size="15" class="text-muted shrink-0" aria-hidden="true" />
              <span class="text-highlighted">{{ donor.phone || "No phone on record" }}</span>
            </div>
            <div class="flex items-center gap-2.5">
              <Building2 :size="15" class="text-muted shrink-0" aria-hidden="true" />
              <span class="text-highlighted capitalize">{{ donor.donor_type }}</span>
            </div>
          </dl>
        </div>

        <div class="card flex flex-col gap-3">
          <h2 class="text-base font-semibold text-highlighted">Funding Activity</h2>
          <dl class="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt class="text-xs text-muted">Grants Linked</dt>
              <dd class="text-lg font-bold text-highlighted tabular-nums">{{ grants.length }}</dd>
            </div>
            <div>
              <dt class="text-xs text-muted">Donations Recorded</dt>
              <dd class="text-lg font-bold text-highlighted tabular-nums">{{ donations.length }}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div v-else-if="activeTab === 'grants'">
        <EmptyState
          v-if="grants.length === 0"
          title="No Grants Linked"
          message="No grant agreements are currently registered for this donor."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Donor grants">
          <table class="data-table">
            <thead>
              <tr>
                <th>Ref Code</th>
                <th>Grant Title</th>
                <th class="num-col">Total Amount</th>
                <th>Period</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="g in grants"
                :key="g.id"
                class="group/row cursor-pointer"
                @click="handleRowClick($event, () => router.push(`/fundraising/grants/${g.id}`))"
              >
                <td class="code-cell">
                  <a
                    :href="`/fundraising/grants/${g.id}`"
                    class="inline-flex items-center gap-1 font-bold text-highlighted hover:text-primary no-underline"
                    @click.prevent="router.push(`/fundraising/grants/${g.id}`)"
                  >
                    <span>{{ g.reference_code }}</span>
                    <ArrowUpRight :size="12" aria-hidden="true" />
                  </a>
                </td>
                <td><strong>{{ g.title }}</strong></td>
                <td class="num-col font-mono font-bold tabular-nums">
                  {{ g.currency }} {{ g.total_amount }}
                </td>
                <td class="tabular-nums text-muted">
                  {{ g.start_date || "—" }} to {{ g.end_date || "—" }}
                </td>
                <td><StatusBadge :status="g.status" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else-if="activeTab === 'donations'">
        <EmptyState
          v-if="donations.length === 0"
          title="No Donations Recorded"
          message="No direct contributions or grant disbursements logged for this donor yet."
        />
        <div v-else class="card table-card" tabindex="0" role="region" aria-label="Donor donations">
          <table class="data-table">
            <thead>
              <tr>
                <th>Received Date</th>
                <th class="num-col">Amount</th>
                <th>Method</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in donations" :key="d.id">
                <td class="tabular-nums">{{ new Date(d.received_at).toLocaleDateString() }}</td>
                <td class="num-col font-mono font-bold tabular-nums">
                  {{ d.currency }} {{ d.amount }}
                </td>
                <td class="capitalize">{{ d.payment_method.replace(/_/g, " ") }}</td>
                <td><StatusBadge :status="d.status" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </PageShell>
</template>
