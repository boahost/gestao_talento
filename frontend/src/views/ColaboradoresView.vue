<script setup>
import { ref, onMounted, computed } from 'vue';
import { api } from '../api/client.js';
import { useToast } from '../composables/useToast.js';
import { useAuth } from '../stores/auth.js';
import Icon from '../components/Icon.vue';
import Modal from '../components/Modal.vue';

const toast = useToast();
const auth = useAuth();
const list = ref([]);
const cargos = ref([]);
const senioridades = ref([]);
const loading = ref(true);
const saving = ref(false);
const q = ref('');
const filtroStatus = ref('todos');

const showModal = ref(false);
const editing = ref(null);
const form = ref(blank());
const certInput = ref('');
const formInput = ref('');

function blank() {
  return {
    nome: '', email: '', senha: '', celular: '', cargo_id: '',
    senioridade: '', area: '', data_admissao: '', certificacoes: [], formacoes: [],
  };
}

async function fetchAll() {
  loading.value = true;
  try {
    const [c, cg, sen] = await Promise.all([
      api.get('/colaboradores'),
      api.get('/cargos'),
      api.get('/catalogos/senioridade'),
    ]);
    list.value = c;
    cargos.value = cg.items;
    senioridades.value = sen.items.filter((s) => s.ativo);
  } finally { loading.value = false; }
}
onMounted(fetchAll);

const filtered = computed(() => {
  let r = list.value;
  if (filtroStatus.value !== 'todos') r = r.filter((c) => c.status === filtroStatus.value);
  if (q.value.trim()) {
    const t = q.value.toLowerCase();
    r = r.filter((c) => c.nome.toLowerCase().includes(t) || (c.cargo_nome || '').toLowerCase().includes(t) || (c.email || '').toLowerCase().includes(t));
  }
  return r;
});

function openNew() { editing.value = null; form.value = blank(); certInput.value = ''; formInput.value = ''; showModal.value = true; }
function openEdit(c) {
  editing.value = c;
  form.value = {
    nome: c.nome, email: c.email || '', senha: '', celular: c.celular || '',
    cargo_id: c.cargo_id || '', senioridade: c.senioridade === '—' ? '' : c.senioridade,
    area: c.area === '—' ? '' : c.area, data_admissao: c.data_admissao || '',
    certificacoes: [...(c.certificacoes || [])], formacoes: [...(c.formacoes || [])],
  };
  certInput.value = ''; formInput.value = '';
  showModal.value = true;
}

function addCert() { const v = certInput.value.trim(); if (v) { form.value.certificacoes.push(v); certInput.value = ''; } }
function addForm() { const v = formInput.value.trim(); if (v) { form.value.formacoes.push(v); formInput.value = ''; } }

async function save() {
  if (!form.value.nome || !form.value.email) { toast.error('Nome e e-mail são obrigatórios.'); return; }
  if (!editing.value && (!form.value.senha || form.value.senha.length < 6)) { toast.error('Senha temporária mínima de 6 caracteres.'); return; }
  saving.value = true;
  try {
    const payload = { ...form.value, cargo_id: form.value.cargo_id || null };
    if (editing.value) {
      if (!payload.senha) delete payload.senha;
      await api.put(`/colaboradores/${editing.value.id}`, payload);
      toast.success('Colaborador atualizado.');
    } else {
      await api.post('/colaboradores', payload);
      toast.success('Colaborador cadastrado.');
    }
    showModal.value = false;
    await fetchAll();
  } catch (e) { toast.error(e.message); }
  finally { saving.value = false; }
}

async function toggleStatus(c) {
  try {
    await api.patch(`/colaboradores/${c.id}/status`);
    c.status = c.status === 'ativo' ? 'inativo' : 'ativo';
    toast.success(`Acesso ${c.status === 'ativo' ? 'habilitado' : 'desabilitado'}.`);
  } catch (e) { toast.error(e.message); }
}

const ativos = computed(() => list.value.filter((c) => c.status === 'ativo').length);
</script>

<template>
  <div class="page-head">
    <div>
      <h1 class="page-title">Colaboradores</h1>
      <p class="page-sub">Cadastre colaboradores e vincule ao cargo para habilitar o acesso ao sistema.</p>
    </div>
    <button v-if="auth.can('colaboradores','criar')" class="btn btn--gold" @click="openNew"><Icon name="plus" :size="17" /> Novo colaborador</button>
  </div>

  <div class="stat-grid" style="margin-bottom:18px">
    <div class="stat"><div class="stat__ico"><Icon name="users" :size="20" /></div><div class="stat__label">Total</div><div class="stat__value">{{ list.length }}</div></div>
    <div class="stat"><div class="stat__ico"><Icon name="userCheck" :size="20" /></div><div class="stat__label">Com acesso</div><div class="stat__value">{{ ativos }}</div></div>
    <div class="stat"><div class="stat__ico"><Icon name="userX" :size="20" /></div><div class="stat__label">Sem acesso</div><div class="stat__value">{{ list.length - ativos }}</div></div>
  </div>

  <div class="card">
    <div class="card__head">
      <span class="card__title">Colaboradores ({{ filtered.length }})</span>
      <div class="row">
        <select v-model="filtroStatus" class="select" style="width:auto">
          <option value="todos">Todos</option>
          <option value="ativo">Ativos</option>
          <option value="inativo">Inativos</option>
        </select>
        <div class="search" style="width:280px">
          <Icon name="search" :size="16" class="ico" />
          <input v-model="q" placeholder="Buscar por nome, cargo ou e-mail…" />
        </div>
      </div>
    </div>

    <div v-if="loading" class="center-load"><div class="spinner"></div></div>
    <div v-else class="table-wrap">
      <table class="tbl">
        <thead><tr>
          <th>Nome</th><th>Cargo</th><th>Senioridade</th><th>Área</th><th>E-mail</th><th>Celular</th><th>Status</th><th style="text-align:right">Ações</th>
        </tr></thead>
        <tbody>
          <tr v-for="c in filtered" :key="c.id">
            <td class="strong">{{ c.nome }}</td>
            <td :class="{ dim: !c.cargo_nome }">{{ c.cargo_nome || '—' }}</td>
            <td :class="{ dim: !c.senioridade || c.senioridade === '—' }">{{ c.senioridade || '—' }}</td>
            <td :class="{ dim: !c.area || c.area === '—' }">{{ c.area || '—' }}</td>
            <td :class="{ dim: !c.email }">{{ c.email || '—' }}</td>
            <td :class="{ dim: !c.celular }">{{ c.celular || '—' }}</td>
            <td>
              <span class="badge badge--dot" :class="c.status === 'ativo' ? 'badge--ok' : 'badge--off'">{{ c.status === 'ativo' ? 'Ativo' : 'Inativo' }}</span>
            </td>
            <td>
              <div class="row" style="justify-content:flex-end;gap:6px">
                <button v-if="auth.can('colaboradores','editar')" class="icon-act" title="Editar" @click="openEdit(c)"><Icon name="edit" :size="15" /></button>
                <button v-if="auth.can('colaboradores','editar')" class="icon-act" :title="c.status === 'ativo' ? 'Desabilitar acesso' : 'Habilitar acesso'" @click="toggleStatus(c)">
                  <Icon :name="c.status === 'ativo' ? 'userX' : 'userCheck'" :size="15" />
                </button>
                <span v-if="!auth.can('colaboradores','editar')" class="dim">—</span>
              </div>
            </td>
          </tr>
          <tr v-if="!filtered.length"><td colspan="8" class="empty">Nenhum colaborador encontrado.</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- Modal -->
  <Modal v-if="showModal" :title="editing ? 'Editar Colaborador' : 'Novo Colaborador'" wide @close="showModal = false">
    <div class="grid-2">
      <div class="field" style="grid-column:1/-1">
        <label class="field__label">Nome completo *</label>
        <input v-model="form.nome" class="input" placeholder="Nome do colaborador" />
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
        <label class="field__label">Celular <span class="field__hint">(WhatsApp)</span></label>
        <input v-model="form.celular" class="input" placeholder="(11) 99999-9999" />
      </div>
      <div class="field">
        <label class="field__label">Área / Departamento</label>
        <input v-model="form.area" class="input" placeholder="Ex.: Fábrica de Software" />
      </div>
      <div class="field">
        <label class="field__label">Cargo</label>
        <select v-model="form.cargo_id" class="select">
          <option value="">Selecione…</option>
          <option v-for="c in cargos" :key="c.id" :value="c.id">{{ c.nome }}</option>
        </select>
      </div>
      <div class="field">
        <label class="field__label">Senioridade</label>
        <select v-model="form.senioridade" class="select">
          <option value="">Selecione…</option>
          <option v-for="s in senioridades" :key="s.id" :value="s.nome">{{ s.nome }}</option>
        </select>
      </div>
      <div class="field">
        <label class="field__label">Data de admissão</label>
        <input v-model="form.data_admissao" class="input" type="date" />
      </div>
    </div>

    <div class="divider"></div>

    <div class="grid-2">
      <div>
        <div class="between" style="margin-bottom:8px"><span class="card__title">Certificações</span></div>
        <div class="search" style="margin-bottom:8px">
          <input v-model="certInput" placeholder="Adicionar certificação…" @keyup.enter="addCert" />
          <button class="btn btn--ghost btn--sm" @click="addCert"><Icon name="plus" :size="14" /></button>
        </div>
        <div class="wrap">
          <span v-for="(c, i) in form.certificacoes" :key="i" class="chip chip--gold chip--rm" @click="form.certificacoes.splice(i, 1)">{{ c }} <Icon name="x" :size="12" /></span>
          <span v-if="!form.certificacoes.length" class="muted" style="font-size:13px">Nenhum item.</span>
        </div>
      </div>
      <div>
        <div class="between" style="margin-bottom:8px"><span class="card__title">Formações / Qualificações</span></div>
        <div class="search" style="margin-bottom:8px">
          <input v-model="formInput" placeholder="Adicionar formação…" @keyup.enter="addForm" />
          <button class="btn btn--ghost btn--sm" @click="addForm"><Icon name="plus" :size="14" /></button>
        </div>
        <div class="wrap">
          <span v-for="(c, i) in form.formacoes" :key="i" class="chip chip--rm" @click="form.formacoes.splice(i, 1)">{{ c }} <Icon name="x" :size="12" /></span>
          <span v-if="!form.formacoes.length" class="muted" style="font-size:13px">Nenhum item.</span>
        </div>
      </div>
    </div>

    <template #footer>
      <button class="btn btn--ghost" @click="showModal = false">Cancelar</button>
      <button class="btn btn--gold" :disabled="saving" @click="save">
        <span v-if="saving" class="spinner" style="width:16px;height:16px;border-color:rgba(0,0,0,.2);border-top-color:#222"></span>
        {{ editing ? 'Salvar alterações' : 'Cadastrar' }}
      </button>
    </template>
  </Modal>
</template>
