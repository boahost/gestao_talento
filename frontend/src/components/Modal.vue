<script setup>
import Icon from './Icon.vue';
defineProps({ title: String, wide: Boolean });
const emit = defineEmits(['close']);
</script>

<template>
  <Teleport to="body">
    <div class="modal-overlay" @mousedown.self="emit('close')">
      <div class="modal" :class="{ 'modal--wide': wide }" role="dialog" aria-modal="true">
        <div class="modal__head">
          <h3 class="modal__title">{{ title }}</h3>
          <button class="modal__x" @click="emit('close')" aria-label="Fechar"><Icon name="x" :size="20" /></button>
        </div>
        <div class="modal__body"><slot /></div>
        <div class="modal__foot" v-if="$slots.footer"><slot name="footer" /></div>
      </div>
    </div>
  </Teleport>
</template>
