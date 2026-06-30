<script setup>
import { ref, onMounted, computed } from 'vue';
import { api } from '../api/client.js';
import { useToast } from '../composables/useToast.js';
import { useAuth } from '../stores/auth.js';
import Icon from '../components/Icon.vue';
import Modal from '../components/Modal.vue';

const toast = useToast();
const auth = useAuth();
const colabComDisc = ref([]);
const todosColab = ref([]);
const selected = ref(null);
const registros = ref([]);
const q = ref('');
const loading = ref(true);

const showModal = ref(false);
const saving = ref(false);
const form = ref({ colaborador_id: '', data: new Date().toISOString().slice(0, 10), D: 20, I: 20, S: 20, C: 20 });

const FATORES = [
  { k: 'D', nome: 'Dominância', cor: '#e02424' },
  { k: 'I', nome: 'Influência', cor: '#f5b301' },
  { k: 'S', nome: 'Estabilidade', cor: '#15a34a' },
  { k: 'C', nome: 'Conformidade', cor: '#2563eb' },
];

async function fetchList() {
  loading.value = true;
  try {
    const [d, c] = await Promise.all([api.get('/disc'), api.get('/colaboradores?status=ativo')]);
    colabComDisc.value = d;
    todosColab.value = c.filter((x) => x.cargo_id);
  } finally { loading.value = false; }
}
onMounted(fetchList);

const filtered = computed(() => {
  const t = q.value.toLowerCase().trim();
  return t ? colabComDisc.value.filter((c) => c.nome.toLowerCase().includes(t) || c.cargo_nome.toLowerCase().includes(t)) : colabComDisc.value;
});

async function select(c) {
  selected.value = c;
  registros.value = await api.get(`/disc/${c.colaborador_id}`);
}

const ultimo = computed(() => registros.value[0] || null);

async function save() {
  if (!form.value.colaborador_id) { toast.error('Selecione o colaborador.'); return; }
  saving.value = true;
  try {
    await api.post('/disc', form.value);
    toast.success('Relatório DISC registrado.');
    showModal.value = false;
    await fetchList();
    const found = colabComDisc.value.find((c) => c.colaborador_id === Number(form.value.colaborador_id));
    if (found) await select(found);
    form.value = { colaborador_id: '', data: new Date().toISOString().slice(0, 10), D: 20, I: 20, S: 20, C: 20 };
  } catch (e) { toast.error(e.message); }
  finally { saving.value = false; }
}

function pct(v) { return Math.round((v / 40) * 100); }
</script>

<template>
  <div class="page-head">
    <div>
      <h1 class="page-title">Relatório DISC</h1>
      <p class="page-sub">Histórico comportamental por colaborador.</p>
    </div>
    <button v-if="auth.can('disc','criar')" class="btn btn--gold" @click="showModal = true"><Icon name="plus" :size="17" /> Registrar</button>
  </div>

  <div class="disc-layout">
    <!-- lista -->
    <div class="card">
      <div class="card__head"><span class="card__title">Colaboradores</span></div>
      <div style="padding:12px 14px"><div class="search"><Icon name="search" :size="16" class="ico" /><input v-model="q" placeholder="Buscar por nome ou cargo…" /></div></div>
      <div class="disc-scroll">
        <button v-for="c in filtered" :key="c.colaborador_id" class="cargo-item" :class="{ active: selected?.colaborador_id === c.colaborador_id }" @click="select(c)">
          <div class="cargo-item__name">{{ c.nome }}</div>
          <div class="cargo-item__meta">{{ c.cargo_nome }} · {{ c.total_registros }} registro{{ c.total_registros === 1 ? '' : 's' }}</div>
        </button>
        <p v-if="!filtered.length && !loading" class="muted" style="padding:16px">Nenhum colaborador com DISC.</p>
      </div>
    </div>

    <!-- detalhe -->
    <div v-if="!selected" class="card empty" style="padding:90px 20px">
      <Icon name="disc" :size="42" class="empty__ico" />
      <p>Selecione um colaborador</p>
    </div>
    <div v-else class="card">
      <div class="card__head">
        <div><h3 style="font-size:18px">{{ selected.nome }}</h3><div class="muted" style="font-size:13px">{{ selected.cargo_nome }}</div></div>
        <span v-if="ultimo" class="badge badge--gold">Perfil: {{ ultimo.perfil }}</span>
      </div>
      <div class="card__body">
        <template v-if="ultimo">
          <div class="card__title" style="margin-bottom:14px">Avaliação mais recente · {{ ultimo.data.split('-').reverse().join('/') }}</div>
          <div class="disc-bars">
            <div v-for="f in FATORES" :key="f.k" class="disc-bar">
              <div class="disc-bar__track"><div class="disc-bar__fill" :style="{ height: pct(ultimo[f.k]) + '%', background: f.cor }"></div></div>
              <div class="disc-bar__val">{{ ultimo[f.k] }}</div>
              <div class="disc-bar__k" :style="{ color: f.cor }">{{ f.k }}</div>
              <div class="disc-bar__nome">{{ f.nome }}</div>
            </div>
          </div>

          <div class="divider"></div>
          <div class="card__title" style="margin-bottom:10px">Histórico</div>
          <div class="table-wrap">
            <table class="tbl">
              <thead><tr><th>Data</th><th>D</th><th>I</th><th>S</th><th>C</th><th>Perfil</th></tr></thead>
              <tbody>
                <tr v-for="r in registros" :key="r.id">
                  <td class="strong">{{ r.data.split('-').reverse().join('/') }}</td>
                  <td>{{ r.D }}</td><td>{{ r.I }}</td><td>{{ r.S }}</td><td>{{ r.C }}</td>
                  <td><span class="badge badge--info">{{ r.perfil }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>
    </div>
  </div>

  <!-- Modal registrar -->
  <Modal v-if="showModal" title="Registrar Relatório DISC" @close="showModal = false">
    <div class="field">
      <label class="field__label">Colaborador</label>
      <select v-model="form.colaborador_id" class="select">
        <option value="">Selecione…</option>
        <option v-for="c in todosColab" :key="c.id" :value="c.id">{{ c.nome }} — {{ c.cargo_nome }}</option>
      </select>
    </div>
    <div class="field">
      <label class="field__label">Data da aplicação</label>
      <input v-model="form.data" type="date" class="input" />
    </div>
    <div class="grid-2" style="grid-template-columns:repeat(4,1fr)">
      <div v-for="f in FATORES" :key="f.k" class="field">
        <label class="field__label" :style="{ color: f.cor }">{{ f.k }} (0–40)</label>
        <input v-model.number="form[f.k]" type="number" min="0" max="40" class="input" style="text-align:center" />
      </div>
    </div>
    <template #footer>
      <button class="btn btn--ghost" @click="showModal = false">Cancelar</button>
      <button class="btn btn--gold" :disabled="saving" @click="save">Salvar</button>
    </template>
  </Modal>
</template>

<style scoped>
.disc-layout { display: grid; grid-template-columns: 320px 1fr; gap: 16px; align-items: start; }
@media (max-width: 980px) { .disc-layout { grid-template-columns: 1fr; } }
.disc-scroll { max-height: 600px; overflow-y: auto; padding: 0 10px 12px; }
.cargo-item { display: block; width: 100%; text-align: left; padding: 11px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--card); margin-bottom: 7px; transition: all 0.12s; }
.cargo-item:hover { border-color: var(--gold); }
.cargo-item.active { border-color: var(--gold); background: var(--gold-soft); }
.cargo-item__name { font-weight: 600; font-size: 13px; }
.cargo-item__meta { font-size: 11.5px; color: var(--muted); margin-top: 3px; }
.disc-bars { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; max-width: 460px; }
.disc-bar { text-align: center; }
.disc-bar__track { height: 150px; width: 46px; margin: 0 auto; background: var(--line-2); border-radius: 10px; display: flex; align-items: flex-end; overflow: hidden; }
.disc-bar__fill { width: 100%; border-radius: 10px 10px 0 0; transition: height 0.4s; }
.disc-bar__val { font-weight: 800; font-size: 18px; margin-top: 8px; }
.disc-bar__k { font-weight: 800; font-size: 15px; }
.disc-bar__nome { font-size: 11px; color: var(--muted); }
</style>
