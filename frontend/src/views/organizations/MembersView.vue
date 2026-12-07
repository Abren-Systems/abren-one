<script setup lang="ts">
import { ref } from "vue";
import { useOrganizations } from "@/composables/useOrganizations";
import type { AddMemberPayload } from "@/api/modules/organizations";
import type { Member } from "@/types/organization";
import PageShell from "@/components/common/PageShell.vue";
import ModalDialog from "@/components/common/ModalDialog.vue";
import MembersTable from "@/components/organizations/MembersTable.vue";
import AddMemberModal from "@/components/organizations/modals/AddMemberModal.vue";

const {
  members,
  membersLoaded,
  membersPagination,
  isLoading,
  errorMessage,
  fieldErrors,
  successMessage,
  addMember,
  activateMember,
  suspendMember,
  revokeMember,
  clearMessages,
} = useOrganizations("members");

const showAdd = ref(false);
const memberPendingRevoke = ref<Member | null>(null);

function openAddMember() {
  clearMessages();
  showAdd.value = true;
}

async function handleAddMember(payload: AddMemberPayload) {
  try {
    await addMember(payload);
    showAdd.value = false;
  } catch {
    // Handled in composable
  }
}

async function confirmRevoke() {
  if (!memberPendingRevoke.value) return;
  try {
    await revokeMember(memberPendingRevoke.value.membership_id);
    memberPendingRevoke.value = null;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <PageShell
    title="Members"
    subtitle="Team members and role assignments."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="!membersLoaded && members.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <MembersTable
      :members="members"
      :page="membersPagination.page"
      :page-size="membersPagination.pageSize"
      :total-items="membersPagination.totalItems"
      :is-loading="isLoading"
      @update:page="membersPagination.setPage"
      @update:page-size="membersPagination.setPageSize"
      @filters-change="membersPagination.setFilters"
      @initial-filters="membersPagination.initFilters"
      @open-add-member="openAddMember"
      @activate-member="activateMember"
      @suspend-member="suspendMember"
      @revoke-member="memberPendingRevoke = $event"
    />

    <AddMemberModal
      :open="showAdd"
      :is-loading="isLoading"
      :error-message="errorMessage"
      :field-errors="fieldErrors"
      @close="showAdd = false"
      @create="handleAddMember"
    />

    <ModalDialog
      :show="!!memberPendingRevoke"
      title="Revoke Membership"
      max-width="440px"
      @close="memberPendingRevoke = null"
    >
      <p class="text-sm text-toned leading-relaxed">
        Are you sure you want to revoke access for <strong>{{ memberPendingRevoke?.username }}</strong>?
        Revoked memberships cannot be reactivated.
      </p>
      <template #footer>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="isLoading"
          @click="memberPendingRevoke = null"
        >
          Cancel
        </button>
        <button
          type="button"
          class="btn btn-danger"
          :disabled="isLoading"
          @click="confirmRevoke"
        >
          {{ isLoading ? "Revoking..." : "Revoke Access" }}
        </button>
      </template>
    </ModalDialog>
  </PageShell>
</template>
