<script setup lang="ts">
import { computed, ref } from "vue";
import { usePrograms } from "@/composables/usePrograms";
import type {
  CreateActivityPayload,
  CreateProgramPayload,
  CreateProjectPayload,
} from "@/types/program";

import ProgramsTab from "@/components/programs/tabs/ProgramsTab.vue";
import ProjectsTab from "@/components/programs/tabs/ProjectsTab.vue";
import ActivitiesTab from "@/components/programs/tabs/ActivitiesTab.vue";

import CreateProgramModal from "@/components/programs/modals/CreateProgramModal.vue";
import CreateProjectModal from "@/components/programs/modals/CreateProjectModal.vue";
import CreateActivityModal from "@/components/programs/modals/CreateActivityModal.vue";
import AlertBanner from "@/components/common/AlertBanner.vue";
import SkeletonLoader from "@/components/common/SkeletonLoader.vue";

type Section = "programs" | "projects" | "activities";

const props = withDefaults(
  defineProps<{
    section?: Section;
  }>(),
  {
    section: "programs",
  }
);

const sectionMeta: Record<Section, { title: string; subtitle: string }> = {
  programs: {
    title: "Programs",
    subtitle: "Strategic multi-year programs and humanitarian scope.",
  },
  projects: {
    title: "Projects",
    subtitle: "Deliverable projects and budget currency allocations.",
  },
  activities: {
    title: "Activities",
    subtitle: "Operational field tasks, deliverables, and due dates.",
  },
};

const currentMeta = computed(() => sectionMeta[props.section]);

const {
  programs,
  projects,
  activities,
  isLoading,
  errorMessage,
  successMessage,
  createProgram,
  createProject,
  createActivity,
  clearMessages,
} = usePrograms();

const showCreateProgramModal = ref(false);
const showCreateProjectModal = ref(false);
const showCreateActivityModal = ref(false);

async function handleCreateProgram(payload: CreateProgramPayload) {
  try {
    await createProgram(payload);
    showCreateProgramModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleCreateProject(payload: CreateProjectPayload) {
  try {
    await createProject(payload);
    showCreateProjectModal.value = false;
  } catch {
    // Handled in composable
  }
}

async function handleCreateActivity(payload: CreateActivityPayload) {
  try {
    await createActivity(payload);
    showCreateActivityModal.value = false;
  } catch {
    // Handled in composable
  }
}
</script>

<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h1 class="page-title">{{ currentMeta.title }}</h1>
        <p class="page-subtitle">{{ currentMeta.subtitle }}</p>
      </div>
    </div>

    <AlertBanner
      v-if="errorMessage"
      type="error"
      :message="errorMessage"
      @dismiss="clearMessages"
    />
    <AlertBanner
      v-if="successMessage"
      type="success"
      :message="successMessage"
      @dismiss="clearMessages"
    />

    <div
      v-if="isLoading && programs.length === 0 && projects.length === 0 && activities.length === 0"
      class="card"
    >
      <SkeletonLoader :rows="4" :header="true" header-width="220px" />
    </div>

    <div v-else class="flex flex-col">
      <ProgramsTab
        v-if="section === 'programs'"
        :programs="programs"
        :is-loading="isLoading"
        @open-create-program="showCreateProgramModal = true"
      />

      <ProjectsTab
        v-else-if="section === 'projects'"
        :projects="projects"
        :programs="programs"
        :is-loading="isLoading"
        @open-create-project="showCreateProjectModal = true"
      />

      <ActivitiesTab
        v-else-if="section === 'activities'"
        :activities="activities"
        :projects="projects"
        :is-loading="isLoading"
        @open-create-activity="showCreateActivityModal = true"
      />
    </div>

    <CreateProgramModal
      :open="showCreateProgramModal"
      :is-loading="isLoading"
      @close="showCreateProgramModal = false"
      @create="handleCreateProgram"
    />

    <CreateProjectModal
      :open="showCreateProjectModal"
      :programs="programs"
      :is-loading="isLoading"
      @close="showCreateProjectModal = false"
      @create="handleCreateProject"
    />

    <CreateActivityModal
      :open="showCreateActivityModal"
      :projects="projects"
      :is-loading="isLoading"
      @close="showCreateActivityModal = false"
      @create="handleCreateActivity"
    />
  </div>
</template>
