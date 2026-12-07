<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Search } from "lucide-vue-next";
import type { Member } from "@/types/organization";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { useUrlQueryParam } from "@/composables/useUrlQuery";

const props = defineProps<{
  members: Member[];
  isLoading?: boolean;
}>();

const searchQuery = useUrlQueryParam("q", "");
const page = ref(1);
const pageSize = ref(25);

const filteredMembers = computed(() => {
  const q = searchQuery.value.toLowerCase();
  return props.members.filter(
    (m) =>
      m.username.toLowerCase().includes(q) ||
      (m.email && m.email.toLowerCase().includes(q)) ||
      m.role.toLowerCase().includes(q)
  );
});

watch(searchQuery, () => {
  page.value = 1;
});

const pagedMembers = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredMembers.value.slice(start, start + pageSize.value);
});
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
            placeholder="Search members by username, email or role..."
            class="search-input search-input--with-icon"
          />
        </div>
      </div>
    </div>

    <div v-if="filteredMembers.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Members Found"
        :message="
          members.length === 0
            ? 'No team members yet. Members are added via invitation from the account settings.'
            : 'No members match your search criteria.'
        "
      />
    </div>

    <div v-else class="flex flex-col gap-3">
      <div class="card table-card" tabindex="0" role="region" aria-label="Members table">
        <table class="data-table">
          <thead>
            <tr>
              <th>Username</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in pagedMembers" :key="m.membership_id">
              <td><strong>{{ m.username }}</strong></td>
              <td>{{ m.email || "–" }}</td>
              <td>
                <span
                  class="role-pill inline-block px-2 py-0.5 bg-elevated rounded-sm text-[0.8125rem] font-semibold text-primary capitalize"
                >
                  {{ m.role }}
                </span>
              </td>
              <td>
                <StatusBadge :status="m.status" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <PaginationBar
        v-model:page="page"
        v-model:page-size="pageSize"
        :total-items="filteredMembers.length"
      />
    </div>
  </div>
</template>
