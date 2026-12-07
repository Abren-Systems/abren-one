<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Search } from "lucide-vue-next";
import type { Donation } from "@/types/fundraising";
import EmptyState from "@/components/common/EmptyState.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const props = defineProps<{
  donations: Donation[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openRecordDonation"): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedMethod = useUrlQueryParam("method", "all");
const page = ref(1);
const pageSize = ref(25);

const filteredDonations = computed(() => {
  return props.donations.filter((d) => {
    const q = searchQuery.value.toLowerCase();
    const matchesSearch =
      d.donor_name.toLowerCase().includes(q) ||
      (d.reference && d.reference.toLowerCase().includes(q));
    const matchesMethod =
      selectedMethod.value === "all" || d.payment_method === selectedMethod.value;
    return matchesSearch && matchesMethod;
  });
});

watch([searchQuery, selectedMethod], () => {
  page.value = 1;
});

const pagedDonations = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredDonations.value.slice(start, start + pageSize.value);
});

const { can } = usePermissions();
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-130">
        <div class="search-input-wrap flex-2">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search donations by donor or reference..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedMethod" class="filter-select flex-1">
          <option value="all">All Methods</option>
          <option value="bank_transfer">Bank Transfer</option>
          <option value="cash">Cash</option>
          <option value="check">Check</option>
          <option value="online">Online</option>
        </select>
      </div>

      <button
        v-if="can('fundraising:record_donation')"
        type="button"
        class="btn btn-primary"
        @click="emit('openRecordDonation')"
      >
        + Record Incoming Contribution
      </button>
    </div>

    <div v-if="filteredDonations.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Contributions Recorded"
        :message="
          donations.length === 0
            ? 'No donations recorded yet. Record incoming contributions from individual and institutional supporters.'
            : 'No contributions match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Donations table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Donor Supporter</th>
              <th class="num-col">Amount</th>
              <th>Payment Method</th>
              <th>Reference</th>
              <th>Received Date</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in pagedDonations" :key="d.id">
              <td><strong>{{ d.donor_name }}</strong></td>
              <td class="num-col font-mono font-semibold">
                {{ d.amount }} {{ d.currency }}
              </td>
              <td>
                <span class="inline-block px-2 py-0.5 bg-elevated rounded-sm text-xs font-semibold text-muted capitalize">
                  {{ d.payment_method.replace('_', ' ') }}
                </span>
              </td>
              <td class="code-cell">{{ d.reference || "—" }}</td>
              <td>{{ new Date(d.received_at).toLocaleDateString() }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredDonations.length"
      />
    </div>
  </div>
</template>
