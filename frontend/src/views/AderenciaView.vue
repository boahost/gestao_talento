<script setup>
import { ref, onMounted, computed } from 'vue';
import { api } from '../api/client.js';
import { useAuth } from '../stores/auth.js';
import { useToast } from '../composables/useToast.js';
import Icon from '../components/Icon.vue';
import Modal from '../components/Modal.vue';
import RadarChart from '../components/RadarChart.vue';

const auth = useAuth();
const toast = useToast();
const colaboradores = ref([]);
const grupos = ref([]);
const linhas = ref([]);
const funcoes = ref([]);
const fGrupo = ref('Todos');
const fLinha = ref('Todos');
const fFuncao = ref('Todos');
const selectedId = ref('');
const result = ref(null);
const loading = ref(false);

const showForm = ref(true);
const showCert = ref(true);
const showEdit = ref(false);
const saving = ref(false);
const editForm = ref([]);

const CORES = {
  verde: '#15a34a', azul: '#2563eb', ouro: '#c98a06', vermelho: '#e02424',
};

onMounted(async () => {
  const [c, gh, cl, cf] = await Promise.all([
    api.get('/colaboradores?status=ativo'),
    api.get('/catalogos/grupos-hierarquicos'),
    api.get('/catalogos/cargos-linha'),
    api.get('/catalogos/cargos-funcao'),
  ]);
  colaboradores.value = c.filter((x) => x.cargo_id);
  grupos.value = gh.items.filter((i) => i.ativo);
  linhas.value = cl.items.filter((i) => i.ativo);
  funcoes.value = cf.items.filter((i) => i.ativo);
});

async function load() {
  if (!selectedId.value) { result.value = null; return; }
  loading.value = true;
  try { result.value = await api.get(`/aderencia/${selectedId.value}`); }
  finally { loading.value = false; }
}

const iscColor = computed(() => result.value ? CORES[result.value.classificacao.cor] : '#2563eb');

const escala = [
  { faixa: '90–100%', label: 'Sênior — Excelente', cor: 'verde' },
  { faixa: '70–89%', label: 'Pleno — Boa (ajustável)', cor: 'azul' },
  { faixa: '50–69%', label: 'Junior — Mínima (riscos)', cor: 'ouro' },
  { faixa: '< 50%', label: 'Baixa (gap relevante)', cor: 'vermelho' },
];

function openEdit() {
  editForm.value = result.value.dimensoes.map((d) => ({ nome: d.nome, tipo: d.tipo, esperado: d.esperado, avaliado: d.avaliado }));
  showEdit.value = true;
}
async function saveAvaliacao() {
  saving.value = true;
  try {
    const hard = {}, soft = {};
    for (const d of editForm.value) (d.tipo === 'Hard' ? hard : soft)[d.nome] = Number(d.avaliado) || 0;
    await api.put(`/aderencia/${selectedId.value}/avaliacao`, { hard, soft });
    toast.success('Avaliação atualizada.');
    showEdit.value = false;
    await load();
  } catch (e) { toast.error(e.message); }
  finally { saving.value = false; }
}

function exportPdf() { window.print(); }
</script>

<template>
  <div class="page-head">
    <div>
      <h1 class="page-title">Aderência por Cargo</h1>
      <p class="page-sub">Cruzamento entre o esperado (Matriz) e o avaliado (técnico + comportamental + curricular).</p>
    </div>
    <button v-if="result" class="btn btn--ghost no-print" @click="exportPdf"><Icon name="book" :size="16" /> Exportar PDF</button>
  </div>

  <!-- Filtros -->
  <div class="card no-print" style="margin-bottom:16px">
    <div class="card__body">
      <div class="filter-grid">
        <div class="field" style="margin:0"><label class="field__label">Grupo Hierárquico</label>
          <select v-model="fGrupo" class="select"><option>Todos</option><option v-for="g in grupos" :key="g.id">{{ g.nome }}</option></select></div>
        <div class="field" style="margin:0"><label class="field__label">Cargo-Linha</label>
          <select v-model="fLinha" class="select"><option>Todos</option><option v-for="g in linhas" :key="g.id">{{ g.nome }}</option></select></div>
        <div class="field" style="margin:0"><label class="field__label">Cargo-Função</label>
          <select v-model="fFuncao" class="select"><option>Todos</option><option v-for="g in funcoes" :key="g.id">{{ g.nome }}</option></select></div>
        <div class="field" style="margin:0"><label class="field__label">Colaborador</label>
          <select v-model="selectedId" class="select" @change="load">
            <option value="">Selecione…</option>
            <option v-for="c in colaboradores" :key="c.id" :value="c.id">{{ c.nome }} — {{ c.cargo_nome }}</option>
          </select></div>
      </div>
      <div class="grid-2" style="margin-top:14px">
        <div class="field" style="margin:0"><label class="field__label">Senioridade (ISC)</label>
          <input class="input" :class="{ 'ro-hl': result }" :value="result ? (result.colaborador.senioridade || result.cargo.senioridade || '—') : ''" placeholder="—" readonly /></div>
        <div class="field" style="margin:0"><label class="field__label">Tempo de Serviço</label>
          <input class="input ro" :value="result ? (result.tempo_servico || '—') : ''" placeholder="—" readonly /></div>
      </div>
    </div>
  </div>

  <div v-if="loading" class="center-load"><div class="spinner"></div></div>

  <div v-else-if="!result" class="card empty" style="padding:90px 20px">
    <Icon name="target" :size="42" class="empty__ico" />
    <p>Selecione um colaborador para ver a aderência</p>
  </div>

  <div v-else-if="result.semCargo" class="card empty" style="padding:60px 20px">
    <p>{{ result.colaborador.nome }} ainda não possui cargo vinculado.</p>
  </div>

  <template v-else>
    <!-- Formações / Certificações -->
    <div class="aderencia-cols">
      <div class="card">
        <div class="card__head" style="cursor:pointer" @click="showForm = !showForm">
          <span class="card__title">Formações</span>
          <div class="row">
            <span v-if="result.curricular.formacoes.faltando" class="badge" style="background:var(--danger-soft);color:var(--danger)">{{ result.curricular.formacoes.faltando }} faltando</span>
            <span v-else class="badge badge--ok">Completo</span>
            <Icon :name="showForm ? 'chevronDown' : 'chevronRight'" :size="16" class="muted" />
          </div>
        </div>
        <div v-if="showForm" class="card__body">
          <div v-for="(f, i) in result.curricular.formacoes.itens" :key="i" class="check-row">
            <span class="check-box" :class="{ on: f.possui }"><Icon v-if="f.possui" name="check" :size="13" /></span>
            <span :class="{ 'check-missing': !f.possui }">{{ f.nome }}</span>
          </div>
          <p v-if="!result.curricular.formacoes.itens.length" class="muted">Nenhuma formação exigida.</p>
        </div>
      </div>

      <div class="card">
        <div class="card__head" style="cursor:pointer" @click="showCert = !showCert">
          <span class="card__title">Certificações</span>
          <div class="row">
            <span v-if="result.curricular.certificacoes.itens.length && result.curricular.certificacoes.faltando" class="badge" style="background:var(--danger-soft);color:var(--danger)">{{ result.curricular.certificacoes.faltando }} faltando</span>
            <Icon :name="showCert ? 'chevronDown' : 'chevronRight'" :size="16" class="muted" />
          </div>
        </div>
        <div v-if="showCert" class="card__body">
          <div v-for="(c, i) in result.curricular.certificacoes.itens" :key="i" class="check-row">
            <span class="check-box" :class="{ on: c.possui }"><Icon v-if="c.possui" name="check" :size="13" /></span>
            <span :class="{ 'check-missing': !c.possui }">{{ c.nome }}</span>
          </div>
          <p v-if="!result.curricular.certificacoes.itens.length" class="muted">Nenhuma certificação registrada.</p>
        </div>
      </div>
    </div>

    <!-- Radar + ISC -->
    <div class="aderencia-cols" style="margin-top:16px">
      <div class="card">
        <div class="card__head"><span class="card__title">Radar — Esperado vs. Avaliado</span></div>
        <div class="card__body" style="display:grid;place-items:center">
          <RadarChart v-if="result.radar.length" :axes="result.radar" :size="380" />
          <p v-else class="muted">Nenhuma dimensão marcada no radar deste cargo.</p>
          <div class="radar-legend">
            <span class="row" style="gap:6px"><span class="leg-dot" style="background:#f5b301"></span> Avaliado</span>
            <span class="row" style="gap:6px"><span class="leg-dot" style="background:#2563eb"></span> Esperado</span>
          </div>
        </div>
      </div>

      <div>
        <div class="isc-card" :style="{ background: iscColor }">
          <div class="isc-card__top"><Icon name="target" :size="15" /> Gaps identificados</div>
          <div class="isc-card__label">Resultado de Aderência (ISC)</div>
          <div class="isc-card__value">{{ result.isc }}%</div>
          <div class="isc-card__class">{{ result.classificacao.label }}</div>
        </div>

        <div class="card" style="margin-top:14px">
          <div class="card__body">
            <p class="muted" style="font-size:12.5px;margin:0 0 12px">
              ISC: só penaliza gaps negativos (avaliado &lt; esperado). Superar o esperado não gera bônus.
            </p>
            <div v-for="e in escala" :key="e.faixa" class="escala-row" :class="{ ativa: e.label === result.classificacao.label }">
              <span class="escala-faixa">{{ e.faixa }}</span>
              <span class="escala-label" :style="{ color: CORES[e.cor] }">· {{ e.label }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Heatmap de gaps -->
    <div class="card" style="margin-top:16px">
      <div class="card__head">
        <span class="card__title">Heatmap de Gaps por Dimensão</span>
        <button v-if="auth.can('aderencia','editar')" class="btn btn--ghost btn--sm no-print" @click="openEdit"><Icon name="edit" :size="14" /> Atualizar</button>
      </div>
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>Competência</th><th>Tipo</th><th>Peso</th><th>Esperado</th><th>Avaliado</th><th>Gap</th><th>Visual</th></tr></thead>
          <tbody>
            <tr v-for="d in result.dimensoes" :key="d.nome" :class="{ 'gap-neg': d.gap < 0 }">
              <td>
                <div class="strong">{{ d.nome }}</div>
                <div v-if="result.avaliado_manual" class="muted" style="font-size:11.5px"><Icon name="edit" :size="11" /> Editado manualmente</div>
              </td>
              <td><span class="badge" :class="d.tipo === 'Hard' ? 'badge--info' : 'badge--gold'">{{ d.tipo }}</span></td>
              <td>{{ d.peso }}</td>
              <td>{{ d.esperado }}</td>
              <td class="strong">{{ d.avaliado }}</td>
              <td><span class="strong" :style="{ color: d.gap < 0 ? 'var(--danger)' : 'var(--success)' }">{{ d.gap > 0 ? '+' : '' }}{{ d.gap }}</span></td>
              <td>
                <span class="vis-dots">
                  <span v-for="n in 5" :key="n" class="vis-dot" :class="{ on: n <= d.avaliado, ok: d.gap >= 0 }"></span>
                </span>
              </td>
            </tr>
            <tr v-if="!result.dimensoes.length"><td colspan="7" class="empty">Nenhuma dimensão no radar deste cargo.</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </template>

  <!-- Modal editar avaliação -->
  <Modal v-if="showEdit" title="Atualizar avaliação (níveis observados)" wide @close="showEdit = false">
    <p class="muted" style="font-size:13px;margin-top:0">Informe o nível avaliado (0–5) de cada competência. O ISC penaliza apenas quando o avaliado fica abaixo do esperado.</p>
    <div class="table-wrap">
      <table class="tbl">
        <thead><tr><th>Competência</th><th>Tipo</th><th>Esperado</th><th style="width:120px">Avaliado</th></tr></thead>
        <tbody>
          <tr v-for="(d, i) in editForm" :key="i">
            <td class="strong">{{ d.nome }}</td>
            <td><span class="badge" :class="d.tipo === 'Hard' ? 'badge--info' : 'badge--gold'">{{ d.tipo }}</span></td>
            <td>{{ d.esperado }}</td>
            <td><input v-model.number="d.avaliado" type="number" min="0" max="5" class="input" style="text-align:center;padding:7px" /></td>
          </tr>
        </tbody>
      </table>
    </div>
    <template #footer>
      <button class="btn btn--ghost" @click="showEdit = false">Cancelar</button>
      <button class="btn btn--gold" :disabled="saving" @click="saveAvaliacao"><Icon name="check" :size="15" /> Salvar avaliação</button>
    </template>
  </Modal>
</template>

<style scoped>
.filter-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
@media (max-width: 880px) { .filter-grid { grid-template-columns: 1fr 1fr; } }
.input.ro { background: var(--bg); color: var(--muted); }
.input.ro-hl { border-color: var(--info); color: var(--info); font-weight: 600; }

.aderencia-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
@media (max-width: 880px) { .aderencia-cols { grid-template-columns: 1fr; } }

.check-row { display: flex; align-items: flex-start; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--line-2); font-size: 13.5px; }
.check-row:last-child { border-bottom: none; }
.check-box { width: 19px; height: 19px; border-radius: 6px; border: 1.5px solid var(--line); display: grid; place-items: center; flex: none; margin-top: 1px; color: #fff; }
.check-box.on { background: var(--success); border-color: var(--success); }
.check-missing { color: var(--danger); }

.isc-card { border-radius: 16px; padding: 22px 24px; color: #fff; text-align: center; box-shadow: var(--shadow); }
.isc-card__top { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; opacity: 0.92; }
.isc-card__label { font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.9; margin-top: 10px; font-weight: 600; }
.isc-card__value { font-size: 56px; font-weight: 800; line-height: 1.05; }
.isc-card__class { font-size: 14px; opacity: 0.95; }

.escala-row { display: flex; gap: 12px; padding: 6px 8px; border-radius: 8px; font-size: 13px; }
.escala-row.ativa { background: var(--bg); font-weight: 600; }
.escala-faixa { width: 78px; font-weight: 700; color: var(--ink); }

.radar-legend { display: flex; gap: 18px; margin-top: 8px; font-size: 12.5px; color: var(--ink-2); }
.leg-dot { width: 11px; height: 11px; border-radius: 50%; }

.gap-neg { background: #fffaf0; }
.vis-dots { display: inline-flex; gap: 3px; }
.vis-dot { width: 14px; height: 10px; border-radius: 3px; background: var(--line); }
.vis-dot.on { background: var(--gold); }
.vis-dot.on.ok { background: var(--success); }
</style>
