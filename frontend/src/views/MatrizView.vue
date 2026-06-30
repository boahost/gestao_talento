<script setup>
import { ref, onMounted, computed, watch } from 'vue';
import { api } from '../api/client.js';
import { useToast } from '../composables/useToast.js';
import { useAuth } from '../stores/auth.js';
import Icon from '../components/Icon.vue';
import Modal from '../components/Modal.vue';

const toast = useToast();
const auth = useAuth();
const summary = ref({ total: 0, ativos: 0, cargos_linha: 0, items: [] });
const selected = ref(null);
const loading = ref(true);
const saving = ref(false);
const q = ref('');

// catálogos para selects
const cat = ref({ grupos: [], linhas: [], funcoes: [], senioridade: [], hard: [], soft: [], certs: [], form: [] });

const showModal = ref(false);
const editing = ref(null);
const form = ref(blank());

function blank() {
  return {
    nome: '', grupo_hierarquico: '', cargo_linha: '', cargo_funcao: '', senioridade: 'Não se aplica',
    objetivo: '', responsabilidades_txt: '',
    hard_skills: [], soft_skills: [], certificacoes: [], formacoes: [],
  };
}

async function fetchAll() {
  loading.value = true;
  try {
    const [s, gh, cl, cf, sen, hs, ss, ce, fo] = await Promise.all([
      api.get('/cargos'),
      api.get('/catalogos/grupos-hierarquicos'),
      api.get('/catalogos/cargos-linha'),
      api.get('/catalogos/cargos-funcao'),
      api.get('/catalogos/senioridade'),
      api.get('/catalogos/hard-skills'),
      api.get('/catalogos/soft-skills'),
      api.get('/catalogos/certificacoes'),
      api.get('/catalogos/formacoes'),
    ]);
    summary.value = s;
    cat.value = {
      grupos: gh.items.filter((i) => i.ativo), linhas: cl.items.filter((i) => i.ativo),
      funcoes: cf.items.filter((i) => i.ativo), senioridade: sen.items.filter((i) => i.ativo),
      hard: hs.items.filter((i) => i.ativo), soft: ss.items.filter((i) => i.ativo),
      certs: ce.items.filter((i) => i.ativo), form: fo.items.filter((i) => i.ativo),
    };
    if (s.items.length && !selected.value) selectCargo(s.items[0]);
  } finally { loading.value = false; }
}
onMounted(fetchAll);

const filtered = computed(() => {
  const t = q.value.toLowerCase().trim();
  return t ? summary.value.items.filter((c) => c.nome.toLowerCase().includes(t)) : summary.value.items;
});

async function selectCargo(c) {
  selected.value = await api.get(`/cargos/${c.id}`);
}

function openNew() {
  editing.value = null; form.value = blank(); showModal.value = true;
}
function openEdit() {
  const c = selected.value;
  editing.value = c;
  form.value = {
    nome: c.nome, grupo_hierarquico: c.grupo_hierarquico, cargo_linha: c.cargo_linha,
    cargo_funcao: c.cargo_funcao, senioridade: c.senioridade, objetivo: c.objetivo || '',
    responsabilidades_txt: (c.responsabilidades || []).join('\n'),
    hard_skills: (c.hard_skills || []).map((s) => ({ ...s })),
    soft_skills: (c.soft_skills || []).map((s) => ({ ...s })),
    certificacoes: [...(c.certificacoes || [])], formacoes: [...(c.formacoes || [])],
  };
  showModal.value = true;
}

function addSkill(kind) { form.value[kind].push({ nome: '', nivel: 3, peso: 3 }); }
function addCatItem(kind) { form.value[kind].push(''); }

async function save() {
  if (!form.value.nome) { toast.error('Nome do cargo é obrigatório.'); return; }
  saving.value = true;
  try {
    const payload = {
      nome: form.value.nome, grupo_hierarquico: form.value.grupo_hierarquico,
      cargo_linha: form.value.cargo_linha, cargo_funcao: form.value.cargo_funcao,
      senioridade: form.value.senioridade, objetivo: form.value.objetivo,
      responsabilidades: form.value.responsabilidades_txt.split(/[\n;]/).map((r) => r.trim()).filter(Boolean),
      hard_skills: form.value.hard_skills.filter((s) => s.nome),
      soft_skills: form.value.soft_skills.filter((s) => s.nome),
      certificacoes: form.value.certificacoes.filter(Boolean),
      formacoes: form.value.formacoes.filter(Boolean),
    };
    let saved;
    if (editing.value) { saved = await api.put(`/cargos/${editing.value.id}`, payload); toast.success('Cargo atualizado.'); }
    else { saved = await api.post('/cargos', payload); toast.success('Cargo cadastrado.'); }
    showModal.value = false;
    await fetchAll();
    selected.value = saved;
  } catch (e) { toast.error(e.message); }
  finally { saving.value = false; }
}

async function remove() {
  if (!confirm(`Excluir o cargo "${selected.value.nome}"?`)) return;
  await api.del(`/cargos/${selected.value.id}`);
  toast.success('Cargo excluído.');
  selected.value = null;
  await fetchAll();
  if (summary.value.items.length) selectCargo(summary.value.items[0]);
}
</script>

<template>
  <div class="page-head">
    <div>
      <h1 class="page-title">Matriz de Competências</h1>
      <p class="page-sub">Arquétipo esperado de cada cargo (hard & soft skills, certificações, formações).</p>
    </div>
    <button v-if="auth.can('matriz','criar')" class="btn btn--gold" @click="openNew"><Icon name="plus" :size="17" /> Novo cargo</button>
  </div>

  <div class="stat-grid" style="margin-bottom:18px">
    <div class="stat stat--accent"><div class="stat__ico"><Icon name="matrix" :size="20" /></div><div class="stat__label">Cargos cadastrados</div><div class="stat__value">{{ summary.total }}</div></div>
    <div class="stat"><div class="stat__ico"><Icon name="check" :size="20" /></div><div class="stat__label">Ativos</div><div class="stat__value">{{ summary.ativos }}</div></div>
    <div class="stat"><div class="stat__ico"><Icon name="briefcase" :size="20" /></div><div class="stat__label">Cargos-linha</div><div class="stat__value">{{ summary.cargos_linha }}</div></div>
  </div>

  <div class="matriz">
    <!-- lista -->
    <div class="card matriz__list">
      <div class="card__head"><span class="card__title">Cargos</span></div>
      <div style="padding:12px 14px">
        <div class="search"><Icon name="search" :size="16" class="ico" /><input v-model="q" placeholder="Buscar cargo…" /></div>
      </div>
      <div class="matriz__scroll">
        <button
          v-for="c in filtered" :key="c.id"
          class="cargo-item" :class="{ active: selected?.id === c.id }"
          @click="selectCargo(c)"
        >
          <div class="cargo-item__top">
            <span class="cargo-item__name">{{ c.nome }}</span>
            <span class="badge badge--ok" style="font-size:10px">ATIVO</span>
          </div>
          <div class="cargo-item__meta">{{ c.grupo_hierarquico }} · {{ c.cargo_linha }} · {{ c.senioridade }}</div>
        </button>
        <p v-if="!filtered.length" class="muted" style="padding:16px">Nenhum cargo.</p>
      </div>
    </div>

    <!-- detalhe -->
    <div class="card matriz__detail">
      <div v-if="!selected" class="empty" style="padding:90px 20px">
        <Icon name="matrix" :size="40" class="empty__ico" />
        <p>Selecione um cargo para ver os detalhes</p>
      </div>
      <template v-else>
        <div class="card__head">
          <div>
            <h3 style="font-size:18px">{{ selected.nome }}</h3>
            <div class="muted" style="font-size:13px;margin-top:3px">{{ selected.grupo_hierarquico }} · {{ selected.cargo_linha }} · {{ selected.cargo_funcao }} · {{ selected.senioridade }}</div>
          </div>
          <div class="row">
            <button v-if="auth.can('matriz','editar')" class="btn btn--ghost btn--sm" @click="openEdit"><Icon name="edit" :size="14" /> Editar</button>
            <button v-if="auth.can('matriz','excluir')" class="btn btn--danger btn--sm" @click="remove"><Icon name="trash" :size="14" /></button>
          </div>
        </div>
        <div class="card__body">
          <div v-if="selected.objetivo" class="detail-block">
            <div class="detail-label">Objetivo do cargo</div>
            <p>{{ selected.objetivo }}</p>
          </div>
          <div v-if="selected.responsabilidades?.length" class="detail-block">
            <div class="detail-label">Principais responsabilidades</div>
            <ul class="resp-list"><li v-for="(r, i) in selected.responsabilidades" :key="i">{{ r }}</li></ul>
          </div>

          <div class="skill-cols">
            <div>
              <div class="detail-label">Hard Skills <span class="muted">({{ selected.hard_skills.length }})</span></div>
              <div v-for="s in selected.hard_skills" :key="s.nome" class="skill-row">
                <span class="skill-row__name">{{ s.nome }}</span>
                <span class="tag-level"><span v-for="n in 5" :key="n" class="dot" :class="{ off: n > s.nivel }"></span></span>
                <span class="skill-row__peso" :title="'Peso ' + s.peso">P{{ s.peso }}</span>
              </div>
              <p v-if="!selected.hard_skills.length" class="muted">Nenhuma.</p>
            </div>
            <div>
              <div class="detail-label">Soft Skills <span class="muted">({{ selected.soft_skills.length }})</span></div>
              <div v-for="s in selected.soft_skills" :key="s.nome" class="skill-row">
                <span class="skill-row__name">{{ s.nome }}</span>
                <span class="tag-level"><span v-for="n in 5" :key="n" class="dot" :class="{ off: n > s.nivel }"></span></span>
                <span class="skill-row__peso">P{{ s.peso }}</span>
              </div>
              <p v-if="!selected.soft_skills.length" class="muted">Nenhuma.</p>
            </div>
          </div>

          <div class="skill-cols" style="margin-top:16px">
            <div>
              <div class="detail-label">Certificações</div>
              <div class="wrap"><span v-for="c in selected.certificacoes" :key="c" class="chip chip--gold">{{ c }}</span><span v-if="!selected.certificacoes.length" class="muted">Nenhuma.</span></div>
            </div>
            <div>
              <div class="detail-label">Formações / Qualificações</div>
              <div class="wrap"><span v-for="c in selected.formacoes" :key="c" class="chip">{{ c }}</span><span v-if="!selected.formacoes.length" class="muted">Nenhuma.</span></div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>

  <!-- Modal cargo -->
  <Modal v-if="showModal" :title="editing ? 'Editar cargo' : 'Novo cargo'" wide @close="showModal = false">
    <div class="modal-cols">
      <div>
        <div class="card__title" style="margin-bottom:12px">Dados do cargo</div>
        <div class="field"><label class="field__label">Nome do cargo *</label><input v-model="form.nome" class="input" placeholder="Ex.: Desenvolvedor Full-Stack Pl" /></div>
        <div class="grid-2">
          <div class="field"><label class="field__label">Grupo Hierárquico</label>
            <select v-model="form.grupo_hierarquico" class="select"><option value="">Selecione…</option><option v-for="g in cat.grupos" :key="g.id" :value="g.nome">{{ g.nome }}</option></select></div>
          <div class="field"><label class="field__label">Cargo-Linha</label>
            <select v-model="form.cargo_linha" class="select"><option value="">Selecione…</option><option v-for="g in cat.linhas" :key="g.id" :value="g.nome">{{ g.nome }}</option></select></div>
          <div class="field"><label class="field__label">Cargo-Função</label>
            <select v-model="form.cargo_funcao" class="select"><option value="">Selecione…</option><option v-for="g in cat.funcoes" :key="g.id" :value="g.nome">{{ g.nome }}</option></select></div>
          <div class="field"><label class="field__label">Senioridade</label>
            <select v-model="form.senioridade" class="select"><option v-for="g in cat.senioridade" :key="g.id" :value="g.nome">{{ g.nome }}</option></select></div>
        </div>
        <div class="card__title" style="margin:8px 0 12px">Objetivo e responsabilidades</div>
        <div class="field"><label class="field__label">Objetivo do cargo</label><textarea v-model="form.objetivo" class="textarea" style="min-height:64px"></textarea></div>
        <div class="field"><label class="field__label">Responsabilidades <span class="field__hint">(uma por linha)</span></label><textarea v-model="form.responsabilidades_txt" class="textarea"></textarea></div>
      </div>

      <div>
        <!-- Hard skills -->
        <div class="between" style="margin-bottom:8px"><span class="card__title">Hard Skills</span><button class="btn btn--ghost btn--sm" @click="addSkill('hard_skills')"><Icon name="plus" :size="13" /> Adicionar</button></div>
        <div class="field__hint" style="margin-bottom:8px">Nível = domínio esperado (1–5) · Peso = criticidade para o ISC (1–5)</div>
        <div v-for="(s, i) in form.hard_skills" :key="'h' + i" class="skill-edit">
          <select v-model="s.nome" class="select"><option value="">Selecione skill…</option><option v-for="o in cat.hard" :key="o.id" :value="o.nome">{{ o.nome }}</option></select>
          <input v-model.number="s.nivel" type="number" min="1" max="5" class="input num" title="Nível" />
          <input v-model.number="s.peso" type="number" min="1" max="5" class="input num" title="Peso" />
          <button class="icon-act icon-act--danger" @click="form.hard_skills.splice(i, 1)"><Icon name="x" :size="14" /></button>
        </div>
        <p v-if="!form.hard_skills.length" class="muted" style="font-size:13px;margin-bottom:14px">Nenhum item.</p>

        <!-- Soft skills -->
        <div class="between" style="margin:14px 0 8px"><span class="card__title">Soft Skills</span><button class="btn btn--ghost btn--sm" @click="addSkill('soft_skills')"><Icon name="plus" :size="13" /> Adicionar</button></div>
        <div v-for="(s, i) in form.soft_skills" :key="'s' + i" class="skill-edit">
          <select v-model="s.nome" class="select"><option value="">Selecione skill…</option><option v-for="o in cat.soft" :key="o.id" :value="o.nome">{{ o.nome }}</option></select>
          <input v-model.number="s.nivel" type="number" min="1" max="5" class="input num" />
          <input v-model.number="s.peso" type="number" min="1" max="5" class="input num" />
          <button class="icon-act icon-act--danger" @click="form.soft_skills.splice(i, 1)"><Icon name="x" :size="14" /></button>
        </div>
        <p v-if="!form.soft_skills.length" class="muted" style="font-size:13px;margin-bottom:14px">Nenhum item.</p>

        <!-- Certs -->
        <div class="between" style="margin:14px 0 8px"><span class="card__title">Certificações</span><button class="btn btn--ghost btn--sm" @click="addCatItem('certificacoes')"><Icon name="plus" :size="13" /> Adicionar</button></div>
        <div v-for="(c, i) in form.certificacoes" :key="'c' + i" class="skill-edit">
          <select v-model="form.certificacoes[i]" class="select"><option value="">Selecione…</option><option v-for="o in cat.certs" :key="o.id" :value="o.nome">{{ o.nome }}</option></select>
          <button class="icon-act icon-act--danger" @click="form.certificacoes.splice(i, 1)"><Icon name="x" :size="14" /></button>
        </div>
        <p v-if="!form.certificacoes.length" class="muted" style="font-size:13px;margin-bottom:14px">Nenhum item.</p>

        <!-- Formações -->
        <div class="between" style="margin:14px 0 8px"><span class="card__title">Formações</span><button class="btn btn--ghost btn--sm" @click="addCatItem('formacoes')"><Icon name="plus" :size="13" /> Adicionar</button></div>
        <div v-for="(c, i) in form.formacoes" :key="'f' + i" class="skill-edit">
          <select v-model="form.formacoes[i]" class="select"><option value="">Selecione…</option><option v-for="o in cat.form" :key="o.id" :value="o.nome">{{ o.nome }}</option></select>
          <button class="icon-act icon-act--danger" @click="form.formacoes.splice(i, 1)"><Icon name="x" :size="14" /></button>
        </div>
        <p v-if="!form.formacoes.length" class="muted" style="font-size:13px">Nenhum item.</p>
      </div>
    </div>

    <template #footer>
      <button class="btn btn--ghost" @click="showModal = false">Cancelar</button>
      <button class="btn btn--gold" :disabled="saving" @click="save"><Icon name="check" :size="15" /> Salvar</button>
    </template>
  </Modal>
</template>

<style scoped>
.matriz { display: grid; grid-template-columns: 340px 1fr; gap: 16px; align-items: start; }
@media (max-width: 980px) { .matriz { grid-template-columns: 1fr; } }
.matriz__scroll { max-height: 620px; overflow-y: auto; padding: 0 10px 12px; }
.cargo-item { display: block; width: 100%; text-align: left; padding: 12px 13px; border: 1px solid var(--line); border-radius: 11px; background: var(--card); margin-bottom: 8px; transition: all 0.12s; }
.cargo-item:hover { border-color: var(--gold); }
.cargo-item.active { border-color: var(--gold); background: var(--gold-soft); }
.cargo-item__top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cargo-item__name { font-weight: 600; font-size: 13.5px; }
.cargo-item__meta { font-size: 11.5px; color: var(--muted); margin-top: 4px; }

.detail-block { margin-bottom: 18px; }
.detail-label { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--info); font-weight: 700; margin-bottom: 8px; }
.resp-list { margin: 0; padding-left: 18px; color: var(--ink-2); }
.resp-list li { margin-bottom: 4px; }
.skill-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
@media (max-width: 720px) { .skill-cols { grid-template-columns: 1fr; } }
.skill-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--line-2); }
.skill-row__name { flex: 1; font-size: 13px; }
.skill-row__peso { font-size: 11px; font-weight: 700; color: var(--warn); background: var(--gold-soft); padding: 2px 7px; border-radius: 6px; }

.modal-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 26px; }
@media (max-width: 820px) { .modal-cols { grid-template-columns: 1fr; } }
.skill-edit { display: grid; grid-template-columns: 1fr 56px 56px auto; gap: 6px; margin-bottom: 7px; align-items: center; }
.skill-edit .num { text-align: center; padding: 8px 4px; }
.skill-edit:has(.select:only-of-type) { grid-template-columns: 1fr auto; }
</style>
