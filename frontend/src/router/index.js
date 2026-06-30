import { createRouter, createWebHashHistory } from 'vue-router';
import { useAuth } from '../stores/auth.js';
import { useLoading } from '../composables/useLoading.js';

const routes = [
  { path: '/login', name: 'login', component: () => import('../views/LoginView.vue'), meta: { public: true } },
  {
    path: '/',
    component: () => import('../layouts/AppLayout.vue'),
    children: [
      { path: '', redirect: '/dashboard' },
      { path: 'dashboard', name: 'dashboard', component: () => import('../views/DashboardView.vue'), meta: { title: 'Dashboard', modulo: 'dashboard' } },
      { path: 'colaboradores', name: 'colaboradores', component: () => import('../views/ColaboradoresView.vue'), meta: { title: 'Colaboradores', group: 'Pessoas', modulo: 'colaboradores' } },
      { path: 'gestores', name: 'gestores', component: () => import('../views/GestoresView.vue'), meta: { title: 'Gestores', group: 'Pessoas', modulo: 'gestores' } },
      { path: 'matriz', name: 'matriz', component: () => import('../views/MatrizView.vue'), meta: { title: 'Matriz de Competências', group: 'Competências', modulo: 'matriz' } },
      { path: 'radar', name: 'radar', component: () => import('../views/RadarView.vue'), meta: { title: 'Parametrização do Radar', group: 'Competências', modulo: 'radar' } },
      { path: 'aderencia', name: 'aderencia', component: () => import('../views/AderenciaView.vue'), meta: { title: 'Aderência por Cargo', group: 'Competências', modulo: 'aderencia' } },
      { path: 'disc', name: 'disc', component: () => import('../views/DiscView.vue'), meta: { title: 'Relatório DISC', group: 'Pesquisas', modulo: 'disc' } },
      { path: 'perfis', name: 'perfis', component: () => import('../views/PerfisView.vue'), meta: { title: 'Perfis & Permissões', group: 'Acessos', modulo: 'perfis' } },
      { path: 'usuarios', name: 'usuarios', component: () => import('../views/UsuariosView.vue'), meta: { title: 'Usuários', group: 'Acessos', modulo: 'usuarios' } },
      { path: 'config/:tipo', name: 'config', component: () => import('../views/ConfigView.vue'), meta: { title: 'Configurações', group: 'Configurações', modulo: 'configuracoes' } },
      { path: 'sem-acesso', name: 'sem-acesso', component: () => import('../views/SemAcessoView.vue'), meta: { title: 'Sem acesso' } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach((to) => {
  const auth = useAuth();
  const loading = useLoading();
  loading.start();

  if (!to.meta.public && !auth.isAuthenticated) return { name: 'login' };
  if (to.name === 'login' && auth.isAuthenticated) return { name: 'dashboard' };

  // Trava de rota por permissão de visualização do módulo.
  if (to.meta.modulo && !auth.can(to.meta.modulo, 'ver')) {
    if (to.name === 'sem-acesso') return true;
    return { name: 'sem-acesso' };
  }
});

router.afterEach(() => useLoading().stop());
router.onError(() => useLoading().stop());

export default router;
