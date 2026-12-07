<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { Search, ArrowUpRight } from "lucide-vue-next";
import type { Grant } from "@/types/fundraising";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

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

const searchQuery = useUrlQueryParam("q", "");
const selectedStatus = useUrlQueryParam("status", "all");
const page = ref(1);
const pageSize = ref(25);

const filteredGrants = computed(() => {
  return props.grants.filter((g) => {
    const q = searchQuery.value.toLowerCase();
    const matchesSearch =
      g.title.toLowerCase().includes(q) ||
      g.reference_code.toLowerCase().includes(q) ||
      (g.donor_name || "").toLowerCase().includes(q);
    const matchesStatus =
      selectedStatus.value === "all" || g.status === selectedStatus.value;
    return matchesSearch && matchesStatus;
  });
});

watch([searchQuery, selectedStatus], () => {
  page.value = 1;
});

const pagedGrants = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredGrants.value.slice(start, start + pageSize.value);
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
        + New Grant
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

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Grants table">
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
            <tr
              v-for="g in pagedGrants"
              :key="g.id"
              class="group/row cursor-pointer"
              @click="handleRowClick($event, () => openGrant(g.id))"
            >
            <td>
              <a
                :href="`/fundraising/grants/${g.id}`"
                class="inline-flex items-center gap-1.5 font-semibold text-highlighted hover:text-primary no-underline transition-colors"
                @click.prevent="openGrant(g.id)"
              >
                <span>{{ g.title }}</span>
                <ArrowUpRight
                  :size="13"
                  class="opacity-40 group-hover/row:opacity-100 group-hover/row:text-primary transition-all"
                  aria-hidden="true"
                />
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
                class="btn btn-secondary btn-xs"
                :disabled="isLoading"
                @click="emit('awardGrant', g.id)"
              >
                Award
              </button>
              <button
                v-else-if="g.status === 'awarded' && can('fundraising:create_grant')"
                type="button"
                class="btn btn-soft-success btn-xs"
                :disabled="isLoading"
                @click="emit('activateGrant', g.id)"
              >
                Activate
              </button>
              <button
                v-else-if="g.status === 'active' && can('fundraising:create_grant')"
                type="button"
                class="btn btn-soft-danger btn-xs"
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
      <PaginationBar
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredGrants.length"
      />
    </div>
  </div>
</template>
