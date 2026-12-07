<script setup lang="ts">
import { computed, ref } from "vue";
import { useOrganizations } from "@/composables/useOrganizations";
import BranchesTab from "@/components/organizations/tabs/BranchesTab.vue";
import DepartmentsTab from "@/components/organizations/tabs/DepartmentsTab.vue";
import MembersTab from "@/components/organizations/tabs/MembersTab.vue";
import CreateBranchModal from "@/components/organizations/modals/CreateBranchModal.vue";
import CreateDepartmentModal from "@/components/organizations/modals/CreateDepartmentModal.vue";
import type { CreateBranchPayload, CreateDepartmentPayload } from "@/api/modules/organizations";

type Section = "branches" | "departments" | "members";

const props = withDefaults(
  defineProps<{
    section?: Section;
  }>(),
  {
    section: "branches",
  }
);

const sectionMeta: Record<Section, { title: string; subtitle: string }> = {
  branches: {
    title: "Branches",
    subtitle: "Operational offices, regional hubs, and headquarters.",
  },
  departments: {
    title: "Departments",
    subtitle: "Functional units and reporting structures.",
  },
  members: {
    title: "Members",
    subtitle: "Team access and tenant role assignments.",
  },
};

const currentMeta = computed(() => sectionMeta[props.section]);

const {
  branches,
  departments,
  members,
  isLoading,
  errorMessage,
  successMessage,
  createBranch,
  createDepartment,
  clearMessages,
} = useOrganizations();

const showCreateBranch = ref(false);
const showCreateDepartment = ref(false);

async function handleCreateBranch(payload: CreateBranchPayload) {
  await createBranch(payload);
  showCreateBranch.value = false;
}

async function handleCreateDepartment(payload: CreateDepartmentPayload) {
  await createDepartment(payload);
  showCreateDepartment.value = false;
}
</script>

<template>
  <div class="page-container">
    <div class="page-header flex-col items-start gap-1">
      <h1 class="page-title">{{ currentMeta.title }}</h1>
      <p class="page-subtitle">{{ currentMeta.subtitle }}</p>
    </div>

    <div v-if="errorMessage" class="alert alert-error" role="alert">
      <span>{{ errorMessage }}</span>
      <button type="button" class="alert-close" @click="clearMessages">×</button>
    </div>
    <div v-if="successMessage" class="alert alert-success" role="status">
      <span>{{ successMessage }}</span>
      <button type="button" class="alert-close" @click="clearMessages">×</button>
    </div>

    <div class="min-h-75">
      <BranchesTab
        v-if="section === 'branches'"
        :branches="branches"
        :is-loading="isLoading"
        @open-create-branch="showCreateBranch = true"
      />
      <DepartmentsTab
        v-else-if="section === 'departments'"
        :departments="departments"
        :is-loading="isLoading"
        @open-create-department="showCreateDepartment = true"
      />
      <MembersTab
        v-else-if="section === 'members'"
        :members="members"
        :is-loading="isLoading"
      />
    </div>

    <CreateBranchModal
      :open="showCreateBranch"
      :is-loading="isLoading"
      @close="showCreateBranch = false"
      @create="handleCreateBranch"
    />
    <CreateDepartmentModal
      :open="showCreateDepartment"
      :is-loading="isLoading"
      @close="showCreateDepartment = false"
      @create="handleCreateDepartment"
    />
  </div>
</template>
