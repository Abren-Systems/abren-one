<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { Shield, Lock, Eye, EyeOff } from "lucide-vue-next";
import { useAuthStore } from "@/stores/auth";
import { useToastStore } from "@/stores/toast";

const authStore = useAuthStore();
const toastStore = useToastStore();
const router = useRouter();

const username = ref("");
const password = ref("");
const showPassword = ref(false);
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
  <div class="min-h-dvh flex items-center justify-center p-6 bg-muted">
    <div class="w-full max-w-102 bg-default border border-default rounded-lg shadow-md px-8 py-9">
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
          <div class="relative flex items-center">
            <input
              id="password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              class="form-input pr-10"
              :class="{ 'border-error!': passwordError }"
              autocomplete="current-password"
              placeholder="Enter your password"
              :aria-invalid="!!passwordError"
              aria-describedby="password-error"
              @input="passwordError = ''"
            />
            <button
              type="button"
              class="absolute right-2.5 inline-flex items-center justify-center p-1 rounded-sm text-muted hover:text-highlighted bg-transparent border-0 cursor-pointer"
              :aria-label="showPassword ? 'Hide password' : 'Show password'"
              @click="showPassword = !showPassword"
            >
              <component :is="showPassword ? EyeOff : Eye" :size="16" />
            </button>
          </div>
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

      <div class="mt-7 pt-5 border-t border-default text-center text-xs font-medium text-muted tracking-wide">
        <span>Protected Multi-Tenant Boundary</span>
      </div>
    </div>
  </div>
</template>
