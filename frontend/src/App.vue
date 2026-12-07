<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import AppHeader from "@/components/AppHeader.vue";
import AppNavigation from "@/components/AppNavigation.vue";
import ToastContainer from "@/components/common/ToastContainer.vue";

const route = useRoute();
const isLoginPage = computed(() => route.name === "login");
const isMobileNavOpen = ref(false);
</script>

<template>
  <UApp>
    <div v-if="isLoginPage" class="login-layout min-h-dvh bg-muted text-highlighted">
      <router-view />
    </div>

    <div v-else class="app-layout min-h-dvh flex bg-muted text-highlighted">
      <AppNavigation
        :mobile-open="isMobileNavOpen"
        @close-mobile="isMobileNavOpen = false"
      />

      <div class="layout-workspace flex-1 min-w-0 flex flex-col min-h-dvh bg-default">
        <AppHeader @open-mobile-nav="isMobileNavOpen = true" />
        <main
          id="main-content"
          class="main-content flex-1 w-full max-w-(--spacing-container) mx-auto px-4 sm:px-6 lg:px-8 py-6"
        >
          <router-view />
        </main>
      </div>
    </div>

    <!-- Global toast notifications — rendered via Teleport to body -->
    <ToastContainer />
  </UApp>
</template>
