<script setup>
import { ref, onMounted, computed } from 'vue';
import { api } from '../api/client.js';
import { useAuth } from '../stores/auth.js';
import Icon from '../components/Icon.vue';

const auth = useAuth();
const data = ref(null);
const loading = ref(true);

onMounted(async () => {
  try { data.value = await api.get('/dashboard'); }
  finally { loading.value = false; }
});

const kpis = computed(() => {
  if (!data.value) return [];
  const k = data.value.kpis;
  return [
    { label: 'Colaboradores', value: k.colaboradores, hint: `${k.colaboradores_ativos} com acesso ativo`, icon: 'users', accent: true },
    { label: 'Cargos na Matriz', value: k.cargos, hint: 'arquétipos mapeados', icon: 'matrix' },
    { label: 'Gestores', value: k.gestores, hint: 'líderes cadastrados', icon: 'manager' },
    { label: 'DISC aplicados', value: k.disc_aplicados, hint: 'colaboradores avaliados', icon: 'disc' },
  ];
});

const catalogos = computed(() => {
  if (!data.value) return [];
  const k = data.value.kpis;
  return [
    { label: 'Hard Skills', value: k.hard_skills, icon: 'settings' },
    { label: 'Soft Skills', value: k.soft_skills, icon: 'users' },
    { label: 'Certificações', value: k.certificacoes, icon: 'award' },
    { label: 'Formações', value: k.formacoes, icon: 'book' },
  ];
});

const maxGrupo = computed(() => Math.max(1, ...(data.value?.distribuicao_grupo || []).map((d) => d.total)));
const maxSen = computed(() => Math.max(1, ...(data.value?.distribuicao_senioridade || []).map((d) => d.total)));

const coberturaPct = computed(() => {
  const c = data.value?.cobertura_acesso;
  if (!c) return 0;
  const total = c.ativos + c.inativos;
  return total ? Math.round((c.ativos / total) * 100) : 0;
});
</script>

<template>
  <div class="page-head">
    <div>
      <h1 class="page-title">Olá, {{ auth.user?.nome?.split(' ')[0] }} 👋</h1>
      <p class="page-sub">Centro de Gestão de Talentos — visão consolidada de pessoas, competências e maturidade (CMMI 5).</p>
    </div>
  </div>

  <div v-if="loading" class="center-load"><div class="spinner"></div></div>

  <template v-else-if="data">
    <!-- KPIs -->
    <div class="stat-grid">
      <div v-for="k in kpis" :key="k.label" class="stat" :class="{ 'stat--accent': k.accent }">
        <div class="stat__ico"><Icon :name="k.icon" :size="20" /></div>
        <div class="stat__label">{{ k.label }}</div>
        <div class="stat__value">{{ k.value }}</div>
        <div class="stat__hint">{{ k.hint }}</div>
      </div>
    </div>

    <div class="dash-grid">
      <!-- Distribuição por grupo -->
      <div class="card">
        <div class="card__head"><span class="card__title">Distribuição por Grupo Hierárquico</span><Icon name="building" :size="16" class="muted" /></div>
        <div class="card__body">
          <div v-for="d in data.distribuicao_grupo" :key="d.nome" class="bar-row">
            <div class="bar-row__label">{{ d.nome }}</div>
            <div class="bar-track"><div class="bar-fill" :style="{ width: (d.total / maxGrupo * 100) + '%' }"></div></div>
            <div class="bar-row__val">{{ d.total }}</div>
          </div>
          <p v-if="!data.distribuicao_grupo.length" class="muted">Sem colaboradores ativos com cargo.</p>
        </div>
      </div>

      <!-- Distribuição por senioridade -->
      <div class="card">
        <div class="card__head"><span class="card__title">Senioridade dos Ativos</span><Icon name="trending" :size="16" class="muted" /></div>
        <div class="card__body">
          <div v-for="d in data.distribuicao_senioridade" :key="d.nome" class="bar-row">
            <div class="bar-row__label">{{ d.nome }}</div>
            <div class="bar-track"><div class="bar-fill bar-fill--dark" :style="{ width: (d.total / maxSen * 100) + '%' }"></div></div>
            <div class="bar-row__val">{{ d.total }}</div>
          </div>
        </div>
      </div>

      <!-- Cobertura de acesso (donut) -->
      <div class="card">
        <div class="card__head"><span class="card__title">Cobertura de Acesso</span><Icon name="shield" :size="16" class="muted" /></div>
        <div class="card__body donut-body">
          <div class="donut" :style="{ '--p': coberturaPct }">
            <div class="donut__hole">
              <div class="donut__pct">{{ coberturaPct }}%</div>
              <div class="donut__cap">ativos</div>
            </div>
          </div>
          <div class="donut-legend">
            <div class="row"><span class="dot dot--gold"></span> Ativos <b>{{ data.cobertura_acesso.ativos }}</b></div>
            <div class="row"><span class="dot dot--gray"></span> Inativos <b>{{ data.cobertura_acesso.inativos }}</b></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Catálogos -->
    <div class="card" style="margin-top:16px">
      <div class="card__head"><span class="card__title">Base de Competências Cadastradas</span></div>
      <div class="card__body">
        <div class="cat-grid">
          <div v-for="c in catalogos" :key="c.label" class="cat-mini">
            <div class="cat-mini__ico"><Icon :name="c.icon" :size="18" /></div>
            <div><div class="cat-mini__val">{{ c.value }}</div><div class="cat-mini__label">{{ c.label }}</div></div>
          </div>
        </div>
      </div>
    </div>
  </template>
</template>

<style scoped>
.dash-grid { display: grid; grid-template-columns: 1.3fr 1.3fr 1fr; gap: 16px; margin-top: 16px; }
@media (max-width: 1080px) { .dash-grid { grid-template-columns: 1fr; } }

.bar-row { display: grid; grid-template-columns: 180px 1fr 34px; align-items: center; gap: 12px; margin-bottom: 14px; }
.bar-row:last-child { margin-bottom: 0; }
.bar-row__label { font-size: 13px; color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bar-track { height: 10px; background: var(--line-2); border-radius: 99px; overflow: hidden; }
.bar-fill { height: 100%; border-radius: 99px; background: linear-gradient(90deg, var(--gold), #e0930a); }
.bar-fill--dark { background: linear-gradient(90deg, #3a3b41, var(--charcoal)); }
.bar-row__val { font-weight: 700; text-align: right; }

.donut-body { display: flex; align-items: center; gap: 22px; }
.donut {
  --p: 0; width: 130px; height: 130px; border-radius: 50%; flex: none;
  background: conic-gradient(var(--gold) calc(var(--p) * 1%), var(--line) 0);
  display: grid; place-items: center;
}
.donut__hole { width: 92px; height: 92px; border-radius: 50%; background: var(--card); display: grid; place-items: center; text-align: center; }
.donut__pct { font-size: 24px; font-weight: 800; }
.donut__cap { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
.donut-legend { display: flex; flex-direction: column; gap: 10px; font-size: 13px; color: var(--ink-2); }
.donut-legend b { margin-left: 4px; }
.dot { width: 11px; height: 11px; border-radius: 50%; }
.dot--gold { background: var(--gold); }
.dot--gray { background: var(--line); }

.cat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
.cat-mini { display: flex; align-items: center; gap: 12px; padding: 14px; border: 1px solid var(--line); border-radius: 12px; }
.cat-mini__ico { width: 40px; height: 40px; border-radius: 11px; background: var(--gold-soft); color: var(--warn); display: grid; place-items: center; flex: none; }
.cat-mini__val { font-size: 22px; font-weight: 800; line-height: 1; }
.cat-mini__label { font-size: 12.5px; color: var(--muted); margin-top: 3px; }
</style>
