<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { Search } from "lucide-vue-next";
import type { Grant } from "@/types/fundraising";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import { usePermissions } from "@/composables/usePermissions";

const props = defineProps<{
  grants: Grant[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openCreateGrant"): void;
  (e: "awardGrant", grantId: string): void;
  (e: "activateGrant", grantId: string): void;
  (e: "closeGrant", grantId: string): void;
}>();

const searchQuery = ref("");
const selectedStatus = ref<string>("all");

const filteredGrants = computed(() => {
  return props.grants.filter((g) => {
    const q = searchQuery.value.toLowerCase();
    const matchesSearch =
      g.title.toLowerCase().includes(q) ||
      g.reference_code.toLowerCase().includes(q) ||
      g.donor_name.toLowerCase().includes(q);
    const matchesStatus =
      selectedStatus.value === "all" || g.status === selectedStatus.value;
    return matchesSearch && matchesStatus;
  });
});

const { can } = usePermissions();
const router = useRouter();

function openGrant(id: string) {
  router?.push(`/fundraising/grants/${id}`);
}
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
            placeholder="Search by title, donor, or reference code..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedStatus" class="filter-select flex-1">
          <option value="all">All Statuses</option>
          <option value="proposed">Proposed</option>
          <option value="awarded">Awarded</option>
          <option value="active">Active</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      <button
        v-if="can('fundraising:create_grant')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateGrant')"
      >
        + Register Institutional Grant
      </button>
    </div>

    <div v-if="filteredGrants.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Grants Found"
        :message="
          grants.length === 0
            ? 'No institutional grants recorded yet. Register grant agreements to track funding windows and budgets.'
            : 'No grants match your search criteria.'
        "
      />
    </div>

    <div v-else class="card table-card" tabindex="0" role="region" aria-label="Grants table">
      <table class="data-table">
        <thead>
          <tr>
            <th>Grant Title</th>
            <th>Donor Supporter</th>
            <th>Reference Code</th>
            <th class="num-col">Total Amount</th>
            <th>Status</th>
            <th class="text-right">Lifecycle Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="g in filteredGrants" :key="g.id">
            <td>
              <a
                :href="`/fundraising/grants/${g.id}`"
                class="font-semibold text-highlighted hover:text-primary no-underline transition-colors"
                @click.prevent="openGrant(g.id)"
              >
                {{ g.title }}
              </a>
            </td>
            <td>{{ g.donor_name }}</td>
            <td class="code-cell">{{ g.reference_code }}</td>
            <td class="num-col font-mono font-semibold">
              {{ g.total_amount }} {{ g.currency }}
            </td>
            <td>
              <StatusBadge :status="g.status" />
            </td>
            <td class="text-right whitespace-nowrap">
              <button
                v-if="g.status === 'proposed' && can('fundraising:create_grant')"
                type="button"
                class="px-2.5 py-1 text-xs font-semibold rounded-sm border bg-warning-50 text-warning-800 border-warning-200 hover:bg-warning-100 cursor-pointer transition-colors"
                :disabled="isLoading"
                @click="emit('awardGrant', g.id)"
              >
                Award
              </button>
              <button
                v-else-if="g.status === 'awarded' && can('fundraising:create_grant')"
                type="button"
                class="px-2.5 py-1 text-xs font-semibold rounded-sm border bg-success-50 text-success-800 border-success-200 hover:bg-success-100 cursor-pointer transition-colors"
                :disabled="isLoading"
                @click="emit('activateGrant', g.id)"
              >
                Activate
              </button>
              <button
                v-else-if="g.status === 'active' && can('fundraising:create_grant')"
                type="button"
                class="px-2.5 py-1 text-xs font-semibold rounded-sm border bg-error-50 text-error-800 border-error-200 hover:bg-error-100 cursor-pointer transition-colors"
                :disabled="isLoading"
                @click="emit('closeGrant', g.id)"
              >
                Close
              </button>
              <span v-else class="text-muted">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
