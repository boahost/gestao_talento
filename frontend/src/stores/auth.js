import { defineStore } from 'pinia';
import { api } from '../api/client.js';

export const useAuth = defineStore('auth', {
  state: () => ({
    user: JSON.parse(localStorage.getItem('gt_user') || 'null'),
    token: localStorage.getItem('gt_token') || null,
  }),
  getters: {
    isAuthenticated: (s) => !!s.token,
    isAdmin: (s) => !!s.user?.isAdmin,
    initials: (s) => {
      if (!s.user?.nome) return '?';
      const p = s.user.nome.trim().split(/\s+/);
      return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase();
    },
    // can('colaboradores', 'criar') — admin sempre true.
    can: (s) => (modulo, acao = 'ver') => {
      if (s.user?.isAdmin) return true;
      return !!s.user?.permissoes?.[modulo]?.[acao];
    },
  },
  actions: {
    persist() {
      localStorage.setItem('gt_token', this.token);
      localStorage.setItem('gt_user', JSON.stringify(this.user));
    },
    async login(email, senha) {
      const { token, user } = await api.post('/auth/login', { email, senha });
      this.token = token;
      this.user = user;
      this.persist();
      return user;
    },
    // Atualiza perfil/permissões do usuário logado (caso o admin tenha alterado).
    async refresh() {
      if (!this.token) return;
      try {
        const { user } = await api.get('/auth/me');
        this.user = user;
        this.persist();
      } catch { /* mantém estado atual */ }
    },
    logout() {
      this.token = null;
      this.user = null;
      localStorage.removeItem('gt_token');
      localStorage.removeItem('gt_user');
    },
  },
});
