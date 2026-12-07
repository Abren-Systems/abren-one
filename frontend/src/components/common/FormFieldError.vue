<script setup lang="ts">
defineProps<{
  error?: string | null;
}>();
</script>

<template>
  <p v-if="error" class="form-error" role="alert">{{ error }}</p>
</template>
