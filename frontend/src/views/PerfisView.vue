<script setup>
import { ref, onMounted, computed } from 'vue';
import { api } from '../api/client.js';
import { useAuth } from '../stores/auth.js';
import { useToast } from '../composables/useToast.js';
import Icon from '../components/Icon.vue';
import Modal from '../components/Modal.vue';

const auth = useAuth();
const toast = useToast();
const perfis = ref([]);
const modules = ref([]);
const acoes = ref({});
const loading = ref(true);
const saving = ref(false);

const showModal = ref(false);
const editing = ref(null);
const form = ref({ nome: '', descricao: '', permissoes: {} });

const acaoKeys = computed(() => Object.keys(acoes.value)); // ver, criar, editar, excluir

function emptyPerms() {
  const p = {};
  for (const m of modules.value) { p[m.key] = {}; for (const a of m.actions) p[m.key][a] = false; }
  return p;
}

async function fetchAll() {
  loading.value = true;
  try {
    const [p, meta] = await Promise.all([api.get('/perfis'), api.get('/perfis/meta/modulos')]);
    perfis.value = p;
    modules.value = meta.modules;
    acoes.value = meta.acoes;
  } finally { loading.value = false; }
}
onMounted(fetchAll);

function openNew() {
  editing.value = null;
  form.value = { nome: '', descricao: '', permissoes: emptyPerms() };
  showModal.value = true;
}
function openEdit(p) {
  if (p.is_admin) { toast.info('O perfil Administrador tem acesso total e não é editável.'); return; }
  editing.value = p;
  const base = emptyPerms();
  for (const m of modules.value) for (const a of m.actions) base[m.key][a] = !!p.permissoes?.[m.key]?.[a];
  form.value = { nome: p.nome, descricao: p.descricao || '', permissoes: base };
  showModal.value = true;
}

function moduleHas(mKey, acao) {
  const m = modules.value.find((x) => x.key === mKey);
  return m?.actions.includes(acao);
}
function toggleRow(mKey, on) {
  for (const a of modules.value.find((m) => m.key === mKey).actions) form.value.permissoes[mKey][a] = on;
}
function rowAll(mKey) {
  const acts = modules.value.find((m) => m.key === mKey).actions;
  return acts.every((a) => form.value.permissoes[mKey][a]);
}

async function save() {
  if (!form.value.nome.trim()) { toast.error('Informe o nome do perfil.'); return; }
  saving.value = true;
  try {
    if (editing.value) {
      await api.put(`/perfis/${editing.value.id}`, form.value);
      toast.success('Perfil atualizado.');
    } else {
      await api.post('/perfis', form.value);
      toast.success('Perfil criado.');
    }
    showModal.value = false;
    await fetchAll();
    await auth.refresh();
  } catch (e) { toast.error(e.message); }
  finally { saving.value = false; }
}

async function toggle(p) {
  try { await api.patch(`/perfis/${p.id}/toggle`); await fetchAll(); }
  catch (e) { toast.error(e.message); }
}
async function remove(p) {
  if (!confirm(`Excluir o perfil "${p.nome}"?`)) return;
  try { await api.del(`/perfis/${p.id}`); toast.success('Perfil excluído.'); await fetchAll(); }
  catch (e) { toast.error(e.message); }
}

function countPerms(p) {
  if (p.is_admin) return 'Acesso total';
  let n = 0;
  for (const m of Object.values(p.permissoes || {})) for (const v of Object.values(m)) if (v) n++;
  return `${n} permissões`;
}
</script>

<template>
  <div class="page-head">
    <div>
      <h1 class="page-title">Perfis &amp; Permissões</h1>
      <p class="page-sub">Crie perfis e trave o acesso de cada rota por visualização, cadastro, edição e exclusão.</p>
    </div>
    <button v-if="auth.can('perfis','criar')" class="btn btn--gold" @click="openNew"><Icon name="plus" :size="17" /> Novo perfil</button>
  </div>

  <div v-if="loading" class="center-load"><div class="spinner"></div></div>

  <div v-else class="perfil-grid">
    <div v-for="p in perfis" :key="p.id" class="card perfil-card" :class="{ off: !p.ativo }">
      <div class="card__body">
        <div class="between">
          <div class="row" style="gap:10px">
            <div class="perfil-ico" :class="{ admin: p.is_admin }"><Icon :name="p.is_admin ? 'shield' : 'userCheck'" :size="18" /></div>
            <div>
              <div class="row" style="gap:8px"><h3 style="font-size:16px">{{ p.nome }}</h3>
                <span v-if="p.is_admin" class="badge badge--gold">ADMIN</span>
                <span v-if="!p.ativo" class="badge badge--off">Inativo</span>
              </div>
              <div class="muted" style="font-size:12.5px">{{ p.descricao || '—' }}</div>
            </div>
          </div>
        </div>
        <div class="divider"></div>
        <div class="between">
          <div class="muted" style="font-size:12.5px">{{ countPerms(p) }} · {{ p.usuarios_count }} usuário(s)</div>
          <div class="row" style="gap:6px">
            <button v-if="!p.is_admin && auth.can('perfis','editar')" class="icon-act" title="Editar" @click="openEdit(p)"><Icon name="edit" :size="15" /></button>
            <button v-if="!p.is_admin && auth.can('perfis','editar')" class="switch" :class="{ on: p.ativo }" :title="p.ativo ? 'Desativar' : 'Ativar'" @click="toggle(p)"></button>
            <button v-if="!p.is_admin && auth.can('perfis','excluir')" class="icon-act icon-act--danger" title="Excluir" @click="remove(p)"><Icon name="trash" :size="15" /></button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Modal matriz de permissões -->
  <Modal v-if="showModal" :title="editing ? 'Editar perfil' : 'Novo perfil'" wide @close="showModal = false">
    <div class="grid-2">
      <div class="field"><label class="field__label">Nome do perfil *</label><input v-model="form.nome" class="input" placeholder="Ex.: Gestor de Pessoas" /></div>
      <div class="field"><label class="field__label">Descrição</label><input v-model="form.descricao" class="input" placeholder="Breve descrição" /></div>
    </div>

    <div class="card__title" style="margin:6px 0 10px">Permissões por módulo</div>
    <div class="table-wrap perm-table">
      <table class="tbl">
        <thead><tr>
          <th>Módulo</th>
          <th v-for="a in acaoKeys" :key="a" style="text-align:center">{{ acoes[a] }}</th>
          <th style="text-align:center">Tudo</th>
        </tr></thead>
        <tbody>
          <tr v-for="m in modules" :key="m.key">
            <td class="strong">{{ m.label }}</td>
            <td v-for="a in acaoKeys" :key="a" style="text-align:center">
              <input v-if="moduleHas(m.key, a)" type="checkbox" class="chk" v-model="form.permissoes[m.key][a]" />
              <span v-else class="dim">—</span>
            </td>
            <td style="text-align:center">
              <input type="checkbox" class="chk" :checked="rowAll(m.key)" @change="toggleRow(m.key, $event.target.checked)" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <template #footer>
      <button class="btn btn--ghost" @click="showModal = false">Cancelar</button>
      <button class="btn btn--gold" :disabled="saving" @click="save"><Icon name="check" :size="15" /> Salvar</button>
    </template>
  </Modal>
</template>

<style scoped>
.perfil-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 16px; }
.perfil-card.off { opacity: 0.7; }
.perfil-ico { width: 40px; height: 40px; border-radius: 11px; background: var(--info-soft); color: var(--info); display: grid; place-items: center; flex: none; }
.perfil-ico.admin { background: var(--gold-soft); color: #a9730a; }
.perm-table .chk { width: 17px; height: 17px; accent-color: var(--gold); cursor: pointer; }
.perm-table th { position: sticky; top: 0; background: var(--card); }
</style>
