<script setup>
import ToastHost from './components/ToastHost.vue';
import LoadingOverlay from './components/LoadingOverlay.vue';
</script>

<template>
  <RouterView />
  <ToastHost />
  <LoadingOverlay />
</template>
