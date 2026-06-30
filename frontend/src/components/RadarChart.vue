<script setup>
import { computed } from 'vue';

// Radar SVG leve: compara "esperado" x "avaliado" em escala 0–5.
const props = defineProps({
  axes: { type: Array, default: () => [] }, // [{ eixo, esperado, avaliado }]
  max: { type: Number, default: 5 },
  size: { type: Number, default: 360 },
});

const cx = computed(() => props.size / 2);
const cy = computed(() => props.size / 2);
const R = computed(() => props.size / 2 - 64);

function point(i, value) {
  const n = props.axes.length || 1;
  const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
  const r = (value / props.max) * R.value;
  return [cx.value + r * Math.cos(angle), cy.value + r * Math.sin(angle)];
}
function polygon(key) {
  return props.axes.map((a, i) => point(i, a[key]).join(',')).join(' ');
}
function labelPos(i) {
  const n = props.axes.length || 1;
  const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
  const r = R.value + 22;
  return { x: cx.value + r * Math.cos(angle), y: cy.value + r * Math.sin(angle), angle };
}
const rings = [1, 2, 3, 4, 5];
function shortLabel(s) {
  return s.length > 22 ? s.slice(0, 21) + '…' : s;
}
</script>

<template>
  <svg :viewBox="`0 0 ${size} ${size}`" class="radar-svg" :style="{ maxWidth: size + 'px' }">
    <!-- anéis -->
    <polygon
      v-for="ring in rings" :key="ring"
      :points="axes.map((a, i) => point(i, ring).join(',')).join(' ')"
      fill="none" stroke="#e7eaef" stroke-width="1"
    />
    <!-- raios -->
    <line v-for="(a, i) in axes" :key="'r' + i"
      :x1="cx" :y1="cy" :x2="point(i, max)[0]" :y2="point(i, max)[1]"
      stroke="#eef1f5" stroke-width="1" />
    <!-- esperado (azul) -->
    <polygon :points="polygon('esperado')" fill="rgba(37,99,235,0.12)" stroke="#2563eb" stroke-width="2" />
    <circle v-for="(a, i) in axes" :key="'e' + i" :cx="point(i, a.esperado)[0]" :cy="point(i, a.esperado)[1]" r="2.6" fill="#2563eb" />
    <!-- avaliado (dourado) -->
    <polygon :points="polygon('avaliado')" fill="rgba(245,179,1,0.28)" stroke="#f5b301" stroke-width="2" />
    <circle v-for="(a, i) in axes" :key="'p' + i" :cx="point(i, a.avaliado)[0]" :cy="point(i, a.avaliado)[1]" r="3.2" fill="#f5b301" />
    <!-- labels -->
    <text v-for="(a, i) in axes" :key="'l' + i"
      :x="labelPos(i).x" :y="labelPos(i).y"
      :text-anchor="Math.abs(Math.cos((Math.PI*2*i)/(axes.length||1) - Math.PI/2)) < 0.3 ? 'middle' : (labelPos(i).x < cx ? 'end' : 'start')"
      dominant-baseline="middle" class="radar-label">{{ shortLabel(a.eixo) }}</text>
  </svg>
</template>

<style scoped>
.radar-svg { width: 100%; height: auto; }
.radar-label { font-size: 10.5px; fill: #717a89; font-weight: 500; }
</style>
