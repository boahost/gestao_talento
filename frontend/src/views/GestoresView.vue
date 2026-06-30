<script setup>
import { ref, onMounted, computed } from 'vue';
import { api } from '../api/client.js';
import { useToast } from '../composables/useToast.js';
import { useAuth } from '../stores/auth.js';
import Icon from '../components/Icon.vue';
import Modal from '../components/Modal.vue';

const toast = useToast();
const auth = useAuth();
const data = ref({ total: 0, ativos: 0, inativos: 0, items: [] });
const colaboradores = ref([]);
const loading = ref(true);
const saving = ref(false);

const showModal = ref(false);
const editing = ref(null);
const form = ref(blank());
const buscaColab = ref('');

function blank() { return { nome: '', email: '', senha: '', area: '', equipe: [] }; }

async function fetchAll() {
  loading.value = true;
  try {
    const [g, c] = await Promise.all([api.get('/gestores'), api.get('/colaboradores')]);
    data.value = g;
    colaboradores.value = c;
  } finally { loading.value = false; }
}
onMounted(fetchAll);

const colabById = computed(() => Object.fromEntries(colaboradores.value.map((c) => [c.id, c])));
const sugestoes = computed(() => {
  const t = buscaColab.value.toLowerCase().trim();
  if (!t) return [];
  return colaboradores.value
    .filter((c) => !form.value.equipe.includes(c.id) && c.nome.toLowerCase().includes(t))
    .slice(0, 6);
});

function openNew() { editing.value = null; form.value = blank(); buscaColab.value = ''; showModal.value = true; }
async function openEdit(g) {
  editing.value = g;
  const full = await api.get(`/gestores/${g.id}`);
  form.value = { nome: full.nome, email: full.email, senha: '', area: full.area === '—' ? '' : full.area, equipe: [...(full.equipe || [])] };
  buscaColab.value = '';
  showModal.value = true;
}
function addColab(c) { form.value.equipe.push(c.id); buscaColab.value = ''; }
function rmColab(id) { form.value.equipe = form.value.equipe.filter((x) => x !== id); }

async function save() {
  if (!form.value.nome || !form.value.email) { toast.error('Nome e e-mail são obrigatórios.'); return; }
  if (!editing.value && (!form.value.senha || form.value.senha.length < 6)) { toast.error('Senha mínima de 6 caracteres.'); return; }
  saving.value = true;
  try {
    const payload = { ...form.value };
    if (editing.value) {
      if (!payload.senha) delete payload.senha;
      await api.put(`/gestores/${editing.value.id}`, payload);
      toast.success('Gestor atualizado.');
    } else {
      await api.post('/gestores', payload);
      toast.success('Gestor cadastrado.');
    }
    showModal.value = false;
    await fetchAll();
  } catch (e) { toast.error(e.message); }
  finally { saving.value = false; }
}

async function toggleStatus(g) {
  try { await api.patch(`/gestores/${g.id}/status`); await fetchAll(); }
  catch (e) { toast.error(e.message); }
}
</script>

<template>
  <div class="page-head">
    <div>
      <h1 class="page-title">Informar Gestores</h1>
      <p class="page-sub">Cadastre gestores e defina quais colaboradores estão sob sua responsabilidade.</p>
    </div>
    <button v-if="auth.can('gestores','criar')" class="btn btn--gold" @click="openNew"><Icon name="plus" :size="17" /> Novo gestor</button>
  </div>

  <div class="stat-grid" style="margin-bottom:18px">
    <div class="stat stat--accent"><div class="stat__ico"><Icon name="manager" :size="20" /></div><div class="stat__label">Total de gestores</div><div class="stat__value">{{ data.total }}</div></div>
    <div class="stat"><div class="stat__ico"><Icon name="userCheck" :size="20" /></div><div class="stat__label">Ativos</div><div class="stat__value">{{ data.ativos }}</div></div>
    <div class="stat"><div class="stat__ico"><Icon name="userX" :size="20" /></div><div class="stat__label">Inativos</div><div class="stat__value">{{ data.inativos }}</div></div>
  </div>

  <div class="card">
    <div class="card__head"><span class="card__title">Gestores ({{ data.items.length }})</span></div>
    <div v-if="loading" class="center-load"><div class="spinner"></div></div>
    <div v-else class="table-wrap">
      <table class="tbl">
        <thead><tr><th>Nome</th><th>E-mail</th><th>Área</th><th>Equipe</th><th>Status</th><th>Acesso</th><th style="text-align:right">Ações</th></tr></thead>
        <tbody>
          <tr v-for="g in data.items" :key="g.id">
            <td class="strong">{{ g.nome }}</td>
            <td><span class="row" style="gap:6px"><Icon name="mail" :size="14" class="dim" />{{ g.email }}</span></td>
            <td :class="{ dim: g.area === '—' }">{{ g.area }}</td>
            <td>{{ g.equipe_count }} colaborador{{ g.equipe_count === 1 ? '' : 'es' }}</td>
            <td><span class="badge badge--dot" :class="g.status === 'ativo' ? 'badge--ok' : 'badge--off'">{{ g.status === 'ativo' ? 'Ativo' : 'Inativo' }}</span></td>
            <td><span class="badge badge--info"><Icon name="shield" :size="13" /> Vinculado</span></td>
            <td>
              <div class="row" style="justify-content:flex-end;gap:6px">
                <button v-if="auth.can('gestores','editar')" class="icon-act" title="Editar" @click="openEdit(g)"><Icon name="edit" :size="15" /></button>
                <button v-if="auth.can('gestores','editar')" class="icon-act" :title="g.status === 'ativo' ? 'Desativar' : 'Ativar'" @click="toggleStatus(g)"><Icon :name="g.status === 'ativo' ? 'userX' : 'userCheck'" :size="15" /></button>
                <span v-if="!auth.can('gestores','editar')" class="dim">—</span>
              </div>
            </td>
          </tr>
          <tr v-if="!data.items.length"><td colspan="7" class="empty">Nenhum gestor cadastrado.</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <Modal v-if="showModal" :title="editing ? 'Editar Gestor' : 'Novo Gestor'" @close="showModal = false">
    <div class="field">
      <label class="field__label">Nome completo *</label>
      <input v-model="form.nome" class="input" placeholder="Nome do gestor" />
    </div>
    <div class="field">
      <label class="field__label">E-mail * <span class="field__hint">(será o login)</span></label>
      <input v-model="form.email" class="input" type="email" placeholder="email@empresa.com" />
    </div>
    <div class="field">
      <label class="field__label">{{ editing ? 'Nova senha' : 'Senha temporária *' }} <span class="field__hint">(mín. 6)</span></label>
      <input v-model="form.senha" class="input" type="password" :placeholder="editing ? 'deixe em branco p/ manter' : '••••••'" />
    </div>
    <div class="field">
      <label class="field__label">Área / Departamento</label>
      <input v-model="form.area" class="input" placeholder="Ex.: Escritório de Projetos" />
    </div>

    <div class="divider"></div>
    <div class="between" style="margin-bottom:8px"><span class="card__title">Colaboradores da Equipe</span></div>
    <div class="search" style="margin-bottom:10px;position:relative">
      <Icon name="search" :size="16" class="ico" />
      <input v-model="buscaColab" placeholder="Buscar colaborador para adicionar…" />
      <div v-if="sugestoes.length" class="suggest">
        <div v-for="c in sugestoes" :key="c.id" class="suggest__item" @click="addColab(c)">
          <span>{{ c.nome }}</span><span class="muted" style="font-size:12px">{{ c.cargo_nome || '—' }}</span>
        </div>
      </div>
    </div>
    <div class="wrap">
      <span v-for="id in form.equipe" :key="id" class="chip chip--rm" @click="rmColab(id)">{{ colabById[id]?.nome || 'Colaborador' }} <Icon name="x" :size="12" /></span>
      <span v-if="!form.equipe.length" class="muted" style="font-size:13px">Busque um colaborador acima para adicioná-lo à equipe.</span>
    </div>

    <template #footer>
      <button class="btn btn--ghost" @click="showModal = false">Cancelar</button>
      <button class="btn btn--gold" :disabled="saving" @click="save">{{ editing ? 'Salvar' : 'Cadastrar' }}</button>
    </template>
  </Modal>
</template>

<style scoped>
.suggest { position: absolute; top: calc(100% + 6px); left: 0; right: 0; background: var(--card); border: 1px solid var(--line); border-radius: 11px; box-shadow: var(--shadow); z-index: 5; overflow: hidden; }
.suggest__item { display: flex; justify-content: space-between; align-items: center; padding: 10px 13px; cursor: pointer; }
.suggest__item:hover { background: var(--bg); }
</style>
