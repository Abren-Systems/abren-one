<script setup lang="ts">
import { useOrganizations } from "@/composables/useOrganizations";
import PageShell from "@/components/common/PageShell.vue";
import MembersTable from "@/components/organizations/MembersTable.vue";

const { members, isLoading, errorMessage, successMessage, clearMessages } =
  useOrganizations("members");
</script>

<template>
  <PageShell
    title="Members"
    subtitle="Team access and tenant role assignments."
    :error-message="errorMessage"
    :success-message="successMessage"
    :is-loading="isLoading"
    :is-empty="members.length === 0"
    @dismiss-error="clearMessages"
    @dismiss-success="clearMessages"
  >
    <MembersTable :members="members" :is-loading="isLoading" />
  </PageShell>
</template>
