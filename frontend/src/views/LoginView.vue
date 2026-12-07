<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { Shield, Lock } from "lucide-vue-next";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";

const authStore = useAuthStore();
const toastStore = useToastStore();
const router = useRouter();

const username = ref("");
const password = ref("");
const errorMessage = ref("");
const usernameError = ref("");
const passwordError = ref("");

function validateForm(): boolean {
  usernameError.value = "";
  passwordError.value = "";
  let isValid = true;

  if (!username.value.trim()) {
    usernameError.value = "Username is required.";
    isValid = false;
  }

  if (!password.value) {
    passwordError.value = "Password is required.";
    isValid = false;
  }

  return isValid;
}

async function onSubmit() {
  errorMessage.value = "";
  if (!validateForm()) {
    return;
  }

  try {
    await authStore.login({
      username: username.value.trim(),
      password: password.value,
    });
    toastStore.success(`Signed in as ${authStore.user?.username || username.value.trim()}.`);
    router.push({ name: "dashboard" });
  } catch (err: any) {
    errorMessage.value = err?.data?.detail || err?.message || "Invalid credentials.";
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center p-6 bg-linear-to-b from-elevated to-accented">
    <div class="w-full max-w-105 bg-default border border-default rounded-xl shadow-xl px-8 py-10">
      <div class="text-center mb-8">
        <div
          class="size-13 rounded-lg bg-linear-to-br from-primary-600 to-secondary-600 flex items-center justify-center text-inverted mx-auto mb-5 shadow-md"
        >
          <Shield :size="28" />
        </div>
        <h1 class="brand-title text-[1.75rem] font-bold tracking-tight text-highlighted mb-1">
          Abren One
        </h1>
        <p class="text-[0.84375rem] text-muted">
          Nonprofit Operations & Humanitarian Platform
        </p>
      </div>

      <div
        v-if="errorMessage"
        class="error-banner bg-error-50 border border-error-200 text-error-800 rounded-md px-4 py-3 text-[0.84375rem] mb-6"
        role="alert"
      >
        {{ errorMessage }}
      </div>

      <form @submit.prevent="onSubmit" class="flex flex-col" novalidate>
        <div class="form-group">
          <label class="form-label" for="username">Username</label>
          <input
            id="username"
            v-model="username"
            type="text"
            class="form-input"
            :class="{ 'border-error!': usernameError }"
            autocomplete="username"
            autofocus
            placeholder="Enter your username"
            :aria-invalid="!!usernameError"
            aria-describedby="username-error"
            @input="usernameError = ''"
          />
          <span v-if="usernameError" id="username-error" class="form-error" role="alert">
            {{ usernameError }}
          </span>
        </div>

        <div class="form-group">
          <label class="form-label" for="password">Password</label>
          <input
            id="password"
            v-model="password"
            type="password"
            class="form-input"
            :class="{ 'border-error!': passwordError }"
            autocomplete="current-password"
            placeholder="••••••••••••"
            :aria-invalid="!!passwordError"
            aria-describedby="password-error"
            @input="passwordError = ''"
          />
          <span v-if="passwordError" id="password-error" class="form-error" role="alert">
            {{ passwordError }}
          </span>
        </div>

        <button
          type="submit"
          class="btn btn-primary btn-lg login-btn w-full mt-2 font-semibold"
          :disabled="authStore.isLoading"
        >
          <Lock :size="16" />
          <span>{{ authStore.isLoading ? "Signing in..." : "Sign In to Operations" }}</span>
        </button>
      </form>

      <div class="mt-8 text-center text-xs text-dimmed tracking-wide">
        <span>Protected Multi-Tenant Boundary</span>
      </div>
    </div>
  </div>
</template>
