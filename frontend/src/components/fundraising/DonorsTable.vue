<script setup lang="ts">
import { computed, inject } from "vue";
import { routerKey } from "vue-router";
import { ArrowUpRight, Search } from "@lucide/vue";
import type { ListDonorsParams } from "@/api/modules/fundraising";
import type { Donor } from "@/types/fundraising";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

withDefaults(
  defineProps<{
    donors: Donor[];
    page?: number;
    pageSize?: number;
    totalItems?: number;
    isLoading?: boolean;
  }>(),
  {
    page: 1,
    pageSize: 25,
    totalItems: undefined,
    isLoading: false,
  }
);

const emit = defineEmits<{
  (e: "openCreateDonor"): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListDonorsParams): void;
  (e: "initialFilters", filters: ListDonorsParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedType = useUrlQueryParam("type", "all");

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || selectedType.value !== "all"
);

useServerFilters<ListDonorsParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
    donor_type: selectedType.value !== "all" ? selectedType.value : undefined,
  }),
  immediateSources: [selectedType],
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

const { can } = usePermissions();
const router = inject(routerKey, null);

function openDonor(donorId: string) {
  router?.push(`/fundraising/donors/${donorId}`);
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
            placeholder="Search donors by name or email..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedType" class="filter-select flex-1">
          <option value="all">All Types</option>
          <option value="foundation">Foundation</option>
          <option value="individual">Individual</option>
          <option value="corporation">Corporation</option>
          <option value="government">Government</option>
        </select>
      </div>

      <button
        v-if="can('fundraising:create_donor')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateDonor')"
      >
        + New Donor
      </button>
    </div>

    <div v-if="donors.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Donors Found"
        :message="
          !hasActiveFilters
            ? 'No supporters or institutional donors registered yet. Add a donor profile to track pledges and grants.'
            : 'No donors match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Donors table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="d in donors"
              :key="d.id"
              class="group/row cursor-pointer"
              @click="handleRowClick($event, () => openDonor(d.id))"
            >
              <td>
                <a
                  :href="`/fundraising/donors/${d.id}`"
                  class="inline-flex items-center gap-1.5 font-semibold text-highlighted hover:text-primary no-underline transition-colors"
                  @click.prevent="openDonor(d.id)"
                >
                  <span>{{ d.name }}</span>
                  <ArrowUpRight
                    :size="13"
                    class="opacity-40 group-hover/row:opacity-100 group-hover/row:text-primary transition-all"
                    aria-hidden="true"
                  />
                </a>
              </td>
              <td>
                <span class="type-pill inline-block px-2 py-0.5 bg-elevated rounded-sm text-xs font-semibold text-muted capitalize">
                  {{ d.donor_type }}
                </span>
              </td>
              <td>{{ d.email || "—" }}</td>
              <td>{{ d.phone || "—" }}</td>
              <td>
                <StatusBadge :status="d.status || (d.is_active ? 'active' : 'inactive')" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? donors.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
