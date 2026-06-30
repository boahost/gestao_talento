<script setup>
import { ref, onMounted, computed } from 'vue';
import { api } from '../api/client.js';
import { useAuth } from '../stores/auth.js';
import { useToast } from '../composables/useToast.js';
import Icon from '../components/Icon.vue';
import Modal from '../components/Modal.vue';

const auth = useAuth();
const toast = useToast();
const usuarios = ref([]);
const perfis = ref([]);
const loading = ref(true);
const saving = ref(false);
const q = ref('');

const showModal = ref(false);
const editing = ref(null);
const form = ref(blank());

function blank() { return { nome: '', email: '', senha: '', perfil_id: '', ativo: true }; }

async function fetchAll() {
  loading.value = true;
  try {
    const [u, p] = await Promise.all([api.get('/usuarios'), api.get('/perfis')]);
    usuarios.value = u;
    perfis.value = p.filter((x) => x.ativo);
  } finally { loading.value = false; }
}
onMounted(fetchAll);

const filtered = computed(() => {
  const t = q.value.toLowerCase().trim();
  return t ? usuarios.value.filter((u) => u.nome.toLowerCase().includes(t) || u.email.toLowerCase().includes(t) || (u.perfil_nome || '').toLowerCase().includes(t)) : usuarios.value;
});

function openNew() { editing.value = null; form.value = blank(); showModal.value = true; }
function openEdit(u) {
  editing.value = u;
  form.value = { nome: u.nome, email: u.email, senha: '', perfil_id: u.perfil_id || '', ativo: u.ativo };
  showModal.value = true;
}

async function save() {
  if (!form.value.nome || !form.value.email) { toast.error('Nome e e-mail são obrigatórios.'); return; }
  if (!editing.value && (!form.value.senha || form.value.senha.length < 6)) { toast.error('Senha mínima de 6 caracteres.'); return; }
  saving.value = true;
  try {
    const payload = { ...form.value, perfil_id: form.value.perfil_id || null };
    if (editing.value) {
      if (!payload.senha) delete payload.senha;
      await api.put(`/usuarios/${editing.value.id}`, payload);
      toast.success('Usuário atualizado.');
    } else {
      await api.post('/usuarios', payload);
      toast.success('Usuário criado.');
    }
    showModal.value = false;
    await fetchAll();
  } catch (e) { toast.error(e.message); }
  finally { saving.value = false; }
}

async function toggleStatus(u) {
  try { await api.patch(`/usuarios/${u.id}/status`); await fetchAll(); }
  catch (e) { toast.error(e.message); }
}
async function remove(u) {
  if (!confirm(`Excluir o usuário "${u.nome}"?`)) return;
  try { await api.del(`/usuarios/${u.id}`); toast.success('Usuário excluído.'); await fetchAll(); }
  catch (e) { toast.error(e.message); }
}
</script>

<template>
  <div class="page-head">
    <div>
      <h1 class="page-title">Usuários</h1>
      <p class="page-sub">Contas de acesso ao sistema e o perfil (permissões) de cada uma.</p>
    </div>
    <button v-if="auth.can('usuarios','criar')" class="btn btn--gold" @click="openNew"><Icon name="plus" :size="17" /> Novo usuário</button>
  </div>

  <div class="card">
    <div class="card__head">
      <span class="card__title">Usuários ({{ filtered.length }})</span>
      <div class="search" style="width:280px"><Icon name="search" :size="16" class="ico" /><input v-model="q" placeholder="Buscar por nome, e-mail ou perfil…" /></div>
    </div>
    <div v-if="loading" class="center-load"><div class="spinner"></div></div>
    <div v-else class="table-wrap">
      <table class="tbl">
        <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Origem</th><th>Status</th><th style="text-align:right">Ações</th></tr></thead>
        <tbody>
          <tr v-for="u in filtered" :key="u.id">
            <td class="strong">{{ u.nome }}</td>
            <td><span class="row" style="gap:6px"><Icon name="mail" :size="14" class="dim" />{{ u.email }}</span></td>
            <td><span class="badge" :class="u.is_admin ? 'badge--gold' : 'badge--info'">{{ u.perfil_nome }}</span></td>
            <td><span class="badge badge--off">{{ u.intranet ? 'SSO' : 'Local' }}</span></td>
            <td><span class="badge badge--dot" :class="u.ativo ? 'badge--ok' : 'badge--off'">{{ u.ativo ? 'Ativo' : 'Inativo' }}</span></td>
            <td>
              <div class="row" style="justify-content:flex-end;gap:6px">
                <button v-if="auth.can('usuarios','editar')" class="icon-act" title="Editar" @click="openEdit(u)"><Icon name="edit" :size="15" /></button>
                <button v-if="auth.can('usuarios','editar')" class="switch" :class="{ on: u.ativo }" :title="u.ativo ? 'Desativar' : 'Ativar'" @click="toggleStatus(u)"></button>
                <button v-if="auth.can('usuarios','excluir')" class="icon-act icon-act--danger" title="Excluir" @click="remove(u)"><Icon name="trash" :size="15" /></button>
              </div>
            </td>
          </tr>
          <tr v-if="!filtered.length"><td colspan="6" class="empty">Nenhum usuário encontrado.</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <Modal v-if="showModal" :title="editing ? 'Editar usuário' : 'Novo usuário'" @close="showModal = false">
    <div class="field"><label class="field__label">Nome completo *</label><input v-model="form.nome" class="input" placeholder="Nome do usuário" /></div>
    <div class="field"><label class="field__label">E-mail * <span class="field__hint">(login)</span></label><input v-model="form.email" class="input" type="email" placeholder="email@empresa.com" /></div>
    <div class="field">
      <label class="field__label">{{ editing ? 'Nova senha' : 'Senha *' }} <span class="field__hint">(mín. 6)</span></label>
      <input v-model="form.senha" class="input" type="password" :placeholder="editing ? 'deixe em branco p/ manter' : '••••••'" />
    </div>
    <div class="field">
      <label class="field__label">Perfil de acesso</label>
      <select v-model="form.perfil_id" class="select">
        <option value="">Sem perfil (sem permissões)</option>
        <option v-for="p in perfis" :key="p.id" :value="p.id">{{ p.nome }}{{ p.is_admin ? ' (acesso total)' : '' }}</option>
      </select>
    </div>
    <label class="row" style="gap:8px;cursor:pointer"><input type="checkbox" v-model="form.ativo" class="chk" style="width:17px;height:17px;accent-color:var(--gold)" /> Usuário ativo</label>

    <template #footer>
      <button class="btn btn--ghost" @click="showModal = false">Cancelar</button>
      <button class="btn btn--gold" :disabled="saving" @click="save">{{ editing ? 'Salvar' : 'Criar usuário' }}</button>
    </template>
  </Modal>
</template>
