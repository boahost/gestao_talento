<script setup>
import { ref, watch, computed } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api/client.js';
import { useToast } from '../composables/useToast.js';
import { useAuth } from '../stores/auth.js';
import Icon from '../components/Icon.vue';

const route = useRoute();
const toast = useToast();
const auth = useAuth();
const tipo = computed(() => route.params.tipo);
const data = ref({ meta: { titulo: '', sub: '', ordenavel: false }, ativos: 0, items: [] });
const loading = ref(true);
const novo = ref('');
const adding = ref(false);
const editingId = ref(null);
const editValue = ref('');
const dragIndex = ref(null);

async function fetchData() {
  loading.value = true;
  try { data.value = await api.get(`/catalogos/${tipo.value}`); }
  finally { loading.value = false; }
}
watch(tipo, fetchData, { immediate: true });

async function add() {
  const nome = novo.value.trim();
  if (!nome) return;
  adding.value = true;
  try {
    await api.post(`/catalogos/${tipo.value}`, { nome });
    novo.value = '';
    toast.success('Item adicionado.');
    await fetchData();
  } catch (e) { toast.error(e.message); }
  finally { adding.value = false; }
}

function startEdit(it) { editingId.value = it.id; editValue.value = it.nome; }
async function saveEdit(it) {
  if (!editValue.value.trim()) { editingId.value = null; return; }
  try {
    await api.put(`/catalogos/${tipo.value}/${it.id}`, { nome: editValue.value.trim() });
    it.nome = editValue.value.trim();
  } catch (e) { toast.error(e.message); }
  editingId.value = null;
}

async function toggle(it) {
  try { await api.patch(`/catalogos/${tipo.value}/${it.id}/toggle`); it.ativo = !it.ativo; data.value.ativos += it.ativo ? 1 : -1; }
  catch (e) { toast.error(e.message); }
}

// Drag & drop (apenas para catálogos ordenáveis)
function onDragStart(i) { dragIndex.value = i; }
function onDrop(i) {
  if (dragIndex.value === null || dragIndex.value === i) return;
  const arr = data.value.items;
  const [moved] = arr.splice(dragIndex.value, 1);
  arr.splice(i, 0, moved);
  dragIndex.value = null;
  api.patch(`/catalogos/${tipo.value}/reorder`, { order: arr.map((x) => x.id) }).catch(() => {});
}

const ativosCount = computed(() => data.value.items.filter((i) => i.ativo).length);
</script>

<template>
  <div class="page-head">
    <div>
      <h1 class="page-title">{{ data.meta.titulo }}</h1>
      <p class="page-sub">{{ data.meta.sub }}</p>
    </div>
  </div>

  <div v-if="auth.can('configuracoes','criar')" class="card" style="margin-bottom:16px">
    <div class="card__head"><span class="card__title">Adicionar novo</span></div>
    <div class="card__body">
      <div class="row" style="gap:10px">
        <input v-model="novo" class="input" :placeholder="`Novo item em &quot;${data.meta.titulo}&quot;`" @keyup.enter="add" />
        <button class="btn btn--gold" :disabled="adding || !novo.trim()" @click="add"><Icon name="plus" :size="16" /> Adicionar</button>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card__head"><span class="card__title">Itens cadastrados — {{ ativosCount }} ativos</span></div>
    <div v-if="loading" class="center-load"><div class="spinner"></div></div>
    <div v-else class="cfg-list">
      <div
        v-for="(it, i) in data.items" :key="it.id"
        class="cfg-row" :class="{ off: !it.ativo, draggable: data.meta.ordenavel }"
        :draggable="data.meta.ordenavel"
        @dragstart="onDragStart(i)" @dragover.prevent @drop="onDrop(i)"
      >
        <Icon v-if="data.meta.ordenavel" name="menu" :size="15" class="cfg-grip" />
        <template v-if="editingId === it.id">
          <input v-model="editValue" class="input" style="flex:1" @keyup.enter="saveEdit(it)" @keyup.esc="editingId = null" />
          <button class="btn btn--gold btn--sm" @click="saveEdit(it)"><Icon name="check" :size="14" /></button>
        </template>
        <template v-else>
          <span class="cfg-name">{{ it.nome }}</span>
          <span v-if="!it.ativo" class="badge badge--off">Inativo</span>
          <div class="row" style="gap:6px">
            <button v-if="auth.can('configuracoes','editar')" class="icon-act" title="Editar" @click="startEdit(it)"><Icon name="edit" :size="14" /></button>
            <button v-if="auth.can('configuracoes','editar')" class="switch" :class="{ on: it.ativo }" :title="it.ativo ? 'Desativar' : 'Ativar'" @click="toggle(it)"></button>
            <span v-if="!auth.can('configuracoes','editar')" class="dim">—</span>
          </div>
        </template>
      </div>
      <p v-if="!data.items.length" class="empty">Nenhum item cadastrado.</p>
    </div>
  </div>
</template>

<style scoped>
.cfg-list { padding: 6px 8px 12px; }
.cfg-row { display: flex; align-items: center; gap: 12px; padding: 13px 14px; border-bottom: 1px solid var(--line-2); }
.cfg-row:last-child { border-bottom: none; }
.cfg-row.off .cfg-name { color: var(--muted-2); }
.cfg-row.draggable { cursor: grab; }
.cfg-grip { color: var(--muted-2); }
.cfg-name { flex: 1; font-size: 14px; }
</style>
