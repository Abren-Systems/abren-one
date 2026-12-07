<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Search } from "lucide-vue-next";
import type { Branch } from "@/types/organization";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const props = defineProps<{
  branches: Branch[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openCreateBranch"): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const page = ref(1);
const pageSize = ref(25);

const filteredBranches = computed(() => {
  const q = searchQuery.value.toLowerCase();
  return props.branches.filter(
    (b) =>
      b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q)
  );
});

watch(searchQuery, () => {
  page.value = 1;
});

const pagedBranches = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredBranches.value.slice(start, start + pageSize.value);
});

const { can } = usePermissions();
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
            placeholder="Search branches by name or code..."
            class="search-input search-input--with-icon"
          />
        </div>
      </div>

      <button
        v-if="can('org:create_branch')"
        type="button"
        class="btn btn-primary"
        @click="emit('openCreateBranch')"
      >
        + Add Branch
      </button>
    </div>

    <div v-if="filteredBranches.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Branches Found"
        :message="
          branches.length === 0
            ? 'No operational branches registered yet. Add branches to represent geographic or operational offices.'
            : 'No branches match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Branches table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Branch Name</th>
              <th>Code</th>
              <th>Headquarters</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="b in pagedBranches" :key="b.id">
              <td><strong>{{ b.name }}</strong></td>
              <td class="code-cell">{{ b.code }}</td>
              <td>{{ b.is_headquarters ? "Yes" : "No" }}</td>
              <td>
                <StatusBadge :status="b.is_active ? 'active' : 'inactive'" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredBranches.length"
      />
    </div>
  </div>
</template>
