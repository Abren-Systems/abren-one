<script setup lang="ts">
import { computed, ref } from "vue";
import type { Branch } from "@/types/organization";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import { usePermissions } from "@/composables/usePermissions";

const props = defineProps<{
  branches: Branch[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openCreateBranch"): void;
}>();

const searchQuery = ref("");

const filteredBranches = computed(() => {
  const q = searchQuery.value.toLowerCase();
  return props.branches.filter(
    (b) =>
      b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q)
  );
});

const { can } = usePermissions();
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="toolbar">
      <div class="search-filters max-w-105">
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search branches by name or code..."
          class="search-input"
        />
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

    <div v-else class="card table-card">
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
          <tr v-for="b in filteredBranches" :key="b.id">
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
  </div>
</template>
