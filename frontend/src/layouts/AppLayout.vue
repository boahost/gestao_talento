<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '../stores/auth.js';
import Icon from '../components/Icon.vue';

const route = useRoute();
const router = useRouter();
const auth = useAuth();
const open = ref(false);

// Atualiza perfil/permissões ao montar (pega mudanças feitas pelo admin).
onMounted(() => auth.refresh());

const allGroups = [
  {
    label: 'Visão Geral',
    items: [{ to: '/dashboard', icon: 'dashboard', label: 'Dashboard', modulo: 'dashboard' }],
  },
  {
    label: 'Pessoas',
    items: [
      { to: '/colaboradores', icon: 'users', label: 'Colaboradores', modulo: 'colaboradores' },
      { to: '/gestores', icon: 'manager', label: 'Gestores', modulo: 'gestores' },
    ],
  },
  {
    label: 'Competências',
    items: [
      { to: '/matriz', icon: 'matrix', label: 'Matriz de Competências', modulo: 'matriz' },
      { to: '/radar', icon: 'radar', label: 'Parametrização do Radar', modulo: 'radar' },
      { to: '/aderencia', icon: 'target', label: 'Aderência por Cargo', modulo: 'aderencia' },
    ],
  },
  {
    label: 'Pesquisas',
    items: [{ to: '/disc', icon: 'disc', label: 'Relatório DISC', modulo: 'disc' }],
  },
  {
    label: 'Acessos',
    items: [
      { to: '/perfis', icon: 'shield', label: 'Perfis & Permissões', modulo: 'perfis' },
      { to: '/usuarios', icon: 'userCheck', label: 'Usuários', modulo: 'usuarios' },
    ],
  },
  {
    label: 'Configurações',
    items: [
      { to: '/config/grupos-hierarquicos', icon: 'layers', label: 'Grupos Hierárquicos', modulo: 'configuracoes' },
      { to: '/config/cargos-linha', icon: 'briefcase', label: 'Cargos-Linha', modulo: 'configuracoes' },
      { to: '/config/cargos-funcao', icon: 'grid', label: 'Cargos-Função', modulo: 'configuracoes' },
      { to: '/config/senioridade', icon: 'sliders', label: 'Níveis de Senioridade', modulo: 'configuracoes' },
      { to: '/config/hard-skills', icon: 'settings', label: 'Hard Skills', modulo: 'configuracoes' },
      { to: '/config/soft-skills', icon: 'users', label: 'Soft Skills', modulo: 'configuracoes' },
      { to: '/config/certificacoes', icon: 'award', label: 'Certificações', modulo: 'configuracoes' },
      { to: '/config/formacoes', icon: 'book', label: 'Formações', modulo: 'configuracoes' },
    ],
  },
];

// Mostra apenas itens/grupos que o usuário pode visualizar.
const groups = computed(() =>
  allGroups
    .map((g) => ({ ...g, items: g.items.filter((it) => auth.can(it.modulo, 'ver')) }))
    .filter((g) => g.items.length)
);

const crumb = computed(() => {
  const g = route.meta.group;
  const t = route.meta.title || 'Dashboard';
  return g ? { group: g, title: t } : { group: null, title: t };
});

function logout() {
  auth.logout();
  router.push('/login');
}
function isActive(to) {
  return route.path === to;
}
</script>

<template>
  <div class="shell">
    <!-- Sidebar -->
    <aside class="sidebar" :class="{ 'is-open': open }">
      <div class="sidebar__brand">
        <img src="/logo-loglab.png" alt="log,lab." class="brand-img" />
        <div class="brand-sub">Gestão de Talentos</div>
      </div>

      <nav class="sidebar__nav">
        <div v-for="g in groups" :key="g.label" class="nav-group">
          <div class="nav-group__label">{{ g.label }}</div>
          <RouterLink
            v-for="it in g.items" :key="it.to" :to="it.to"
            class="nav-item" :class="{ 'is-active': isActive(it.to) }"
            @click="open = false"
          >
            <Icon :name="it.icon" :size="17" />
            <span>{{ it.label }}</span>
          </RouterLink>
        </div>
      </nav>

      <div class="sidebar__user">
        <div class="user-card">
          <div class="user-avatar">{{ auth.initials }}</div>
          <div class="user-meta">
            <div class="user-name">{{ auth.user?.nome }}</div>
            <div class="user-role">{{ auth.user?.perfil_nome }}</div>
          </div>
          <button class="user-logout" title="Sair" @click="logout"><Icon name="logout" :size="17" /></button>
        </div>
      </div>
    </aside>

    <!-- Overlay mobile -->
    <div v-if="open" class="modal-overlay" style="z-index:35" @click="open = false"></div>

    <!-- Main -->
    <div class="shell__main">
      <header class="topbar">
        <button class="topbar__icon-btn menu-toggle" @click="open = !open"><Icon name="menu" :size="18" /></button>
        <div class="topbar__crumb">
          <span v-if="crumb.group">{{ crumb.group }} · </span><b>{{ crumb.title }}</b>
        </div>
        <div class="topbar__spacer"></div>
        <button class="topbar__icon-btn" title="Guia"><Icon name="help" :size="18" /></button>
        <button class="topbar__icon-btn" title="Notificações"><Icon name="bell" :size="18" /><span class="topbar__dot"></span></button>
      </header>

      <main class="shell__content">
        <RouterView v-slot="{ Component }">
          <component :is="Component" />
        </RouterView>
      </main>
    </div>
  </div>
</template>
