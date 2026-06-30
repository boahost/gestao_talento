<script setup>
import { useLoading } from '../composables/useLoading.js';
const { state } = useLoading();
</script>

<template>
  <Transition name="ld-fade">
    <div v-if="state.visible" class="ld">
      <div class="ld__inner">
        <div class="ld__ring"></div>
        <div class="ld__brand">GESTÃO DE TALENTOS</div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.ld {
  position: fixed; inset: 0; z-index: 200;
  display: grid; place-items: center;
  background:
    radial-gradient(1200px 600px at 50% -10%, #34353c 0%, transparent 60%),
    linear-gradient(180deg, #2b2c30 0%, #1c1d20 100%);
}
.ld__inner { display: flex; flex-direction: column; align-items: center; gap: 30px; }
.ld__ring {
  width: 92px; height: 92px; border-radius: 50%;
  border: 4px solid rgba(255, 255, 255, 0.10);
  border-top-color: var(--gold, #f5b301);
  animation: ld-spin 0.8s linear infinite;
}
.ld__brand {
  color: #fff; font-size: 14px; font-weight: 600;
  letter-spacing: 0.34em; text-indent: 0.34em; white-space: nowrap;
}
@keyframes ld-spin { to { transform: rotate(360deg); } }
.ld-fade-enter-active, .ld-fade-leave-active { transition: opacity 0.35s ease; }
.ld-fade-enter-from, .ld-fade-leave-to { opacity: 0; }
</style>
