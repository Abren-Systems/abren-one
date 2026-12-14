<script setup lang="ts">
import { computed, inject } from "vue";
import { routerKey } from "vue-router";
import { Search, ArrowUpRight } from "@lucide/vue";
import type { ListBeneficiariesParams } from "@/api/modules/beneficiaries";
import type { Beneficiary } from "@/types/beneficiary";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

withDefaults(
  defineProps<{
    beneficiaries: Beneficiary[];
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
  (e: "openRegister"): void;
  (e: "editBeneficiary", beneficiary: Beneficiary): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListBeneficiariesParams): void;
  (e: "initialFilters", filters: ListBeneficiariesParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedVuln = useUrlQueryParam("vulnerability", "all");

const hasActiveFilters = computed(
  () => Boolean(searchQuery.value.trim()) || selectedVuln.value !== "all"
);

useServerFilters<ListBeneficiariesParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
    vulnerability_level: selectedVuln.value !== "all" ? selectedVuln.value : undefined,
  }),
  immediateSources: [selectedVuln],
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

const vulnClasses: Record<string, string> = {
  low: "bg-info-50 text-info-800 border-info-200",
  medium: "bg-warning-50 text-warning-800 border-warning-200",
  high: "bg-warning-100 text-warning-900 border-warning-300",
  critical: "bg-error-50 text-error-800 border-error-200",
};

const { can } = usePermissions();
const router = inject(routerKey, null);

function openBeneficiary(id: string) {
  router?.push(`/beneficiaries/${id}`);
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
            placeholder="Search by name, household, or ID..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedVuln" class="filter-select flex-1">
          <option value="all">All Vulnerability Levels</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
      </div>

      <button
        v-if="can('beneficiaries:register')"
        type="button"
        class="btn btn-primary"
        @click="emit('openRegister')"
      >
        + New Beneficiary
      </button>
    </div>

    <div v-if="beneficiaries.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Beneficiaries Found"
        :message="
          !hasActiveFilters
            ? 'No recipient profiles registered yet. Register an individual, household, or community to track aid deliveries.'
            : 'No beneficiaries match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Beneficiaries table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Name / Household</th>
              <th>Type</th>
              <th>ID / Ration #</th>
              <th>Vulnerability</th>
              <th>Status</th>
              <th v-if="can('beneficiaries:register')" class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="b in beneficiaries"
              :key="b.id"
              class="group/row cursor-pointer"
              @click="handleRowClick($event, () => openBeneficiary(b.id))"
            >
              <td>
                <a
                  :href="`/beneficiaries/${b.id}`"
                  class="inline-flex items-center gap-1.5 font-semibold text-highlighted hover:text-primary no-underline transition-colors"
                  @click.prevent="openBeneficiary(b.id)"
                >
                  <span>{{ b.display_name }}</span>
                  <ArrowUpRight
                    :size="13"
                    class="opacity-40 group-hover/row:opacity-100 group-hover/row:text-primary transition-all"
                    aria-hidden="true"
                  />
                </a>
              </td>
              <td>
                <span class="type-pill inline-block px-2 py-0.5 bg-elevated rounded-sm text-xs font-semibold text-muted capitalize">
                  {{ b.beneficiary_type }}
                </span>
              </td>
              <td class="code-cell">{{ b.identification_number || "—" }}</td>
              <td>
                <span
                  class="inline-block px-2 py-0.5 rounded-full border text-xs font-bold uppercase"
                  :class="vulnClasses[b.vulnerability_level] || 'bg-elevated text-toned border-default'"
                >
                  {{ b.vulnerability_level }}
                </span>
              </td>
              <td>
                <StatusBadge :status="b.status" />
              </td>
              <td v-if="can('beneficiaries:register')" class="text-right whitespace-nowrap">
                <button
                  type="button"
                  class="btn btn-secondary btn-xs"
                  :disabled="isLoading"
                  @click.stop="emit('editBeneficiary', b)"
                >
                  Edit
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        :page="page"
        :page-size="pageSize"
        :total-items="totalItems ?? beneficiaries.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
