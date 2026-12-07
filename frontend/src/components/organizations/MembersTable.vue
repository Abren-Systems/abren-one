<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { getActivePinia } from "pinia";
import { Search } from "lucide-vue-next";
import type { Member } from "@/types/organization";
import EmptyState from "@/components/common/EmptyState.vue";
import StatusBadge from "@/components/common/StatusBadge.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { usePermissions } from "@/composables/usePermissions";
import { useUrlQueryParam } from "@/composables/useUrlQuery";
import { useAuthStore } from "@/stores/auth";

const props = defineProps<{
  members: Member[];
  isLoading?: boolean;
}>();

const emit = defineEmits<{
  (e: "openAddMember"): void;
  (e: "activateMember", membershipId: string): void;
  (e: "suspendMember", membershipId: string): void;
  (e: "revokeMember", member: Member): void;
}>();

const searchQuery = useUrlQueryParam("q", "");
const selectedRole = useUrlQueryParam("role", "all");
const selectedStatus = useUrlQueryParam("status", "all");
const page = ref(1);
const pageSize = ref(25);

const { can } = usePermissions();
const pinia = getActivePinia();
const authStore = pinia ? useAuthStore() : null;

function isSelf(m: Member): boolean {
  return Boolean(authStore?.user?.id && authStore.user.id === m.user_id);
}

const filteredMembers = computed(() => {
  const q = searchQuery.value.toLowerCase();
  return props.members.filter((m) => {
    const matchesSearch =
      !q ||
      m.username.toLowerCase().includes(q) ||
      (m.email && m.email.toLowerCase().includes(q)) ||
      m.role.toLowerCase().includes(q);
    const matchesRole = selectedRole.value === "all" || m.role === selectedRole.value;
    const matchesStatus = selectedStatus.value === "all" || m.status === selectedStatus.value;
    return matchesSearch && matchesRole && matchesStatus;
  });
});

watch([searchQuery, selectedRole, selectedStatus], () => {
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
      <div class="search-filters max-w-155">
        <div class="search-input-wrap flex-2">
          <Search :size="15" class="search-input-icon" aria-hidden="true" />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search members by username, email, or role..."
            class="search-input search-input--with-icon"
          />
        </div>
        <select v-model="selectedRole" class="filter-select flex-1" aria-label="Filter by role">
          <option value="all">All Roles</option>
          <option value="owner">Owner</option>
          <option value="admin">Admin</option>
          <option value="staff">Staff</option>
          <option value="member">Member</option>
        </select>
        <select v-model="selectedStatus" class="filter-select flex-1" aria-label="Filter by status">
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="invited">Invited</option>
          <option value="suspended">Suspended</option>
          <option value="revoked">Revoked</option>
        </select>
      </div>

      <button
        v-if="can('org:manage_members')"
        type="button"
        class="btn btn-primary"
        @click="emit('openAddMember')"
      >
        + New Member
      </button>
    </div>

    <div v-if="filteredMembers.length === 0" class="empty-container py-4">
      <EmptyState
        title="No Members Found"
        :message="
          members.length === 0
            ? 'No team members yet. Add a user account to grant organization access.'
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
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in pagedMembers" :key="m.membership_id">
              <td>
                <div class="flex items-center gap-2">
                  <strong>{{ m.username }}</strong>
                  <span
                    v-if="isSelf(m)"
                    class="text-[0.6875rem] font-medium px-1.5 py-0.25 rounded-xs bg-elevated text-muted"
                  >
                    You
                  </span>
                </div>
              </td>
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
              <td>
                <div v-if="can('org:manage_members') && !isSelf(m) && m.status !== 'revoked'" class="flex gap-1.5 flex-wrap">
                  <button
                    v-if="m.status === 'invited' || m.status === 'suspended'"
                    type="button"
                    class="btn btn-soft-success btn-xs"
                    :disabled="isLoading"
                    @click="emit('activateMember', m.membership_id)"
                  >
                    Activate
                  </button>
                  <button
                    v-if="m.status === 'active'"
                    type="button"
                    class="btn btn-secondary btn-xs"
                    :disabled="isLoading"
                    @click="emit('suspendMember', m.membership_id)"
                  >
                    Suspend
                  </button>
                  <button
                    type="button"
                    class="btn btn-soft-danger btn-xs"
                    :disabled="isLoading"
                    @click="emit('revokeMember', m)"
                  >
                    Revoke
                  </button>
                </div>
                <span v-else class="text-xs text-dimmed">—</span>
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
