<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import AppHeader from "@/components/AppHeader.vue";
import AppNavigation from "@/components/AppNavigation.vue";
import ToastContainer from "@/components/common/ToastContainer.vue";

const route = useRoute();
const isLoginPage = computed(() => route.name === "login");
</script>

<template>
  <UApp>
    <div v-if="isLoginPage" class="login-layout min-h-screen bg-muted text-highlighted">
      <router-view />
    </div>

    <div v-else class="app-layout min-h-screen flex flex-col bg-muted text-highlighted">
      <AppHeader />
      <div class="layout-body flex flex-1">
        <AppNavigation />
        <main
          id="main-content"
          class="main-content flex-1 w-full max-w-(--spacing-container) mx-auto px-10 py-8"
        >
          <router-view />
        </main>
      </div>
    </div>

    <!-- Global toast notifications — rendered via Teleport to body -->
    <ToastContainer />
  </UApp>
</template>
