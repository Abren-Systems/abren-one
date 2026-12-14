<script setup lang="ts">
import { computed, inject } from "vue";
import { routerKey } from "vue-router";
import { Search, ArrowUpRight } from "@lucide/vue";
import type { ListProgramsParams } from "@/api/modules/programs";
import type { Program } from "@/types/program";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useServerFilters } from "@/composables/useServerPagination";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { handleRowClick } from "@/composables/useRowNavigation";

withDefaults(
  defineProps<{
    programs: Program[];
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
  (e: "openCreateProgram"): void;
  (e: "editProgram", program: Program): void;
  (e: "update:page", page: number): void;
  (e: "update:pageSize", size: number): void;
  (e: "filtersChange", filters: ListProgramsParams): void;
  (e: "initialFilters", filters: ListProgramsParams): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const hasActiveFilters = computed(() => Boolean(searchQuery.value.trim()));

useServerFilters<ListProgramsParams>({
  getFilters: () => ({
    search: searchQuery.value.trim() || undefined,
  }),
  debouncedSources: [searchQuery],
  onInitial: (f) => emit("initialFilters", f),
  onEmit: (f) => emit("filtersChange", f),
});

const { can } = usePermissions();
const router = inject(routerKey, null);

function openProgram(id: string) {
  router?.push(`/programs/${id}`);
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-105">
        <div class="search-input-wrap">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search programs by name or description..."
            class="search-input search-input--with-icon"
          />
        </div>
        <span v-if="programs.length > 0" class="text-xs text-muted whitespace-nowrap">
          {{ programs.length }} of {{ totalItems ?? programs.length }}
        </span>
      </div>

      <button
        v-if="can('programs:create')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateProgram')"
      >
        + New Program
      </button>
    </div>

    <div v-if="programs.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Programs Found"
        :message="
          !hasActiveFilters
            ? 'No high-level humanitarian programs defined yet. Create strategic programs (e.g. Health, Nutrition, Emergency Relief) to organize projects.'
            : 'No programs match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Programs table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Program Name</th>
              <th>Strategic Purpose / Description</th>
              <th>Duration</th>
              <th>Status</th>
              <th v-if="can('programs:create')" class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in programs"
              :key="p.id"
              class="group/row cursor-pointer"
              @click="handleRowClick($event, () => openProgram(p.id))"
            >
              <td>
                <a
                  :href="`/programs/${p.id}`"
                  class="inline-flex items-center gap-1.5 font-semibold text-highlighted hover:text-primary no-underline transition-colors"
                  @click.prevent="openProgram(p.id)"
                >
                  <span>{{ p.name }}</span>
                  <ArrowUpRight
                    :size="13"
                    class="opacity-40 group-hover/row:opacity-100 group-hover/row:text-primary transition-all"
                    aria-hidden="true"
                  />
                </a>
              </td>
              <td>{{ p.description || "—" }}</td>
              <td>
                <span v-if="p.start_date || p.end_date" class="text-[0.8125rem] text-muted">
                  {{ p.start_date || "—" }} to {{ p.end_date || "—" }}
                </span>
                <span v-else class="text-muted">Ongoing</span>
              </td>
              <td>
                <StatusBadge :status="p.status || (p.is_active ? 'active' : 'inactive')" />
              </td>
              <td v-if="can('programs:create')" class="text-right whitespace-nowrap">
                <button
                  type="button"
                  class="btn btn-secondary btn-xs"
                  :disabled="isLoading"
                  @click.stop="emit('editProgram', p)"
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
        :total-items="totalItems ?? programs.length"
        @update:page="emit('update:page', $event)"
        @update:page-size="emit('update:pageSize', $event)"
      />
    </div>
  </div>
</template>
