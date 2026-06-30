<script setup>
import { ref, onMounted, computed } from 'vue';
import { api } from '../api/client.js';
import { useToast } from '../composables/useToast.js';
import { useAuth } from '../stores/auth.js';
import Icon from '../components/Icon.vue';

const toast = useToast();
const auth = useAuth();
const podeEditar = computed(() => auth.can('radar', 'editar'));
const cargos = ref([]);
const selected = ref(null);
const radar = ref(null);
const q = ref('');
const loading = ref(true);
const saving = ref(false);

onMounted(async () => {
  try {
    const s = await api.get('/cargos');
    cargos.value = s.items;
    if (cargos.value.length) await select(cargos.value[1] || cargos.value[0]);
  } finally { loading.value = false; }
});

const filtered = computed(() => {
  const t = q.value.toLowerCase().trim();
  return t ? cargos.value.filter((c) => c.nome.toLowerCase().includes(t)) : cargos.value;
});

async function select(c) {
  selected.value = c;
  radar.value = await api.get(`/radar/${c.id}`);
}

async function persist() {
  saving.value = true;
  try {
    await api.put(`/radar/${selected.value.id}`, {
      hard: radar.value.hard_skills.filter((s) => s.no_radar).map((s) => s.nome),
      soft: radar.value.soft_skills.filter((s) => s.no_radar).map((s) => s.nome),
    });
    radar.value.dimensoes_ativas = [...radar.value.hard_skills, ...radar.value.soft_skills].filter((s) => s.no_radar).map((s) => s.nome);
  } catch (e) { toast.error(e.message); }
  finally { saving.value = false; }
}

function toggle(s) { if (!podeEditar.value) return; s.no_radar = !s.no_radar; persist(); }

const hardCount = computed(() => radar.value?.hard_skills.filter((s) => s.no_radar).length || 0);
const softCount = computed(() => radar.value?.soft_skills.filter((s) => s.no_radar).length || 0);
</script>

<template>
  <div class="page-head">
    <div>
      <h1 class="page-title">Parametrização do Radar</h1>
      <p class="page-sub">Defina, cargo a cargo, quais competências da Matriz aparecem no radar de Aderência.</p>
    </div>
  </div>

  <div class="radar-layout">
    <!-- lista -->
    <div class="card">
      <div class="card__head"><span class="card__title">Cargo</span></div>
      <div style="padding:12px 14px"><div class="search"><Icon name="search" :size="16" class="ico" /><input v-model="q" placeholder="Buscar cargo…" /></div></div>
      <div class="radar-scroll">
        <button v-for="c in filtered" :key="c.id" class="cargo-item" :class="{ active: selected?.id === c.id }" @click="select(c)">
          <div class="cargo-item__name">{{ c.nome }}</div>
          <div class="cargo-item__meta">{{ c.grupo_hierarquico }}</div>
        </button>
      </div>
    </div>

    <!-- detalhe -->
    <div v-if="radar" class="card">
      <div class="card__head">
        <div>
          <h3 style="font-size:18px">{{ radar.cargo.nome }}</h3>
          <div class="muted" style="font-size:13px;margin-top:3px;max-width:560px">
            Marque as competências que devem compor o radar. Apenas skills cadastradas na Matriz são exibidas. <span style="color:var(--info);font-weight:600">Itens desmarcados não entram no cálculo do ISC.</span>
          </div>
        </div>
        <span v-if="saving" class="spinner" style="width:18px;height:18px"></span>
      </div>
      <div class="card__body">
        <div class="radar-cols">
          <div>
            <div class="between" style="margin-bottom:10px"><span class="card__title">Hard Skills</span><span class="muted" style="font-size:12px">{{ hardCount }}/{{ radar.hard_skills.length }} no radar</span></div>
            <label v-for="s in radar.hard_skills" :key="s.nome" class="radar-item" :class="{ on: s.no_radar }">
              <input type="checkbox" :checked="s.no_radar" :disabled="!podeEditar" @change="toggle(s)" />
              <span class="radar-item__name">{{ s.nome }}</span>
              <span class="tag-level"><span v-for="n in 5" :key="n" class="dot" :class="{ off: n > s.nivel }"></span></span>
            </label>
            <p v-if="!radar.hard_skills.length" class="muted">Nenhuma hard skill na matriz deste cargo.</p>
          </div>
          <div>
            <div class="between" style="margin-bottom:10px"><span class="card__title">Soft Skills</span><span class="muted" style="font-size:12px">{{ softCount }}/{{ radar.soft_skills.length }} no radar</span></div>
            <label v-for="s in radar.soft_skills" :key="s.nome" class="radar-item" :class="{ on: s.no_radar }">
              <input type="checkbox" :checked="s.no_radar" :disabled="!podeEditar" @change="toggle(s)" />
              <span class="radar-item__name">{{ s.nome }}</span>
              <span class="tag-level"><span v-for="n in 5" :key="n" class="dot" :class="{ off: n > s.nivel }"></span></span>
            </label>
            <p v-if="!radar.soft_skills.length" class="muted">Nenhuma soft skill na matriz deste cargo.</p>
          </div>
        </div>

        <div class="divider"></div>
        <div class="card__title" style="margin-bottom:10px">Dimensões ativas no radar ({{ radar.dimensoes_ativas.length }})</div>
        <div class="wrap">
          <span v-for="d in radar.dimensoes_ativas" :key="d" class="chip chip--gold">{{ d }}</span>
          <span v-if="!radar.dimensoes_ativas.length" class="muted">Nenhuma dimensão ativa.</span>
        </div>
      </div>
    </div>
    <div v-else class="card center-load"><div class="spinner"></div></div>
  </div>
</template>

<style scoped>
.radar-layout { display: grid; grid-template-columns: 320px 1fr; gap: 16px; align-items: start; }
@media (max-width: 980px) { .radar-layout { grid-template-columns: 1fr; } }
.radar-scroll { max-height: 600px; overflow-y: auto; padding: 0 10px 12px; }
.cargo-item { display: block; width: 100%; text-align: left; padding: 11px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--card); margin-bottom: 7px; transition: all 0.12s; }
.cargo-item:hover { border-color: var(--gold); }
.cargo-item.active { border-color: var(--gold); background: var(--gold-soft); }
.cargo-item__name { font-weight: 600; font-size: 13px; }
.cargo-item__meta { font-size: 11.5px; color: var(--muted); margin-top: 3px; }
.radar-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 26px; }
@media (max-width: 720px) { .radar-cols { grid-template-columns: 1fr; } }
.radar-item { display: flex; align-items: center; gap: 11px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; margin-bottom: 7px; cursor: pointer; transition: all 0.12s; }
.radar-item:hover { background: var(--bg); }
.radar-item.on { border-color: rgba(245,179,1,0.4); background: var(--gold-soft); }
.radar-item input { width: 17px; height: 17px; accent-color: var(--gold); }
.radar-item__name { flex: 1; font-size: 13px; }
</style>
