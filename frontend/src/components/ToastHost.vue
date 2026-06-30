<script setup>
import { useToast } from '../composables/useToast.js';
import Icon from './Icon.vue';
const toast = useToast();
</script>

<template>
  <Teleport to="body">
    <div class="toast-wrap">
      <div v-for="t in toast.items" :key="t.id" class="toast" :class="`toast--${t.type}`" @click="toast.dismiss(t.id)">
        <Icon :name="t.type === 'ok' ? 'check' : t.type === 'err' ? 'x' : 'bell'" :size="17" />
        <span class="toast__msg">{{ t.msg }}</span>
      </div>
    </div>
  </Teleport>
</template>
