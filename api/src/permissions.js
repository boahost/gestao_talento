// Taxonomia de módulos e ações usada pelo sistema de perfis/permissões.
// Cada rota da aplicação pode ser travada por: ver (visualização), criar
// (cadastro), editar (edição) e excluir (exclusão).

export const ACOES = {
  ver: 'Visualização',
  criar: 'Cadastro',
  editar: 'Edição',
  excluir: 'Exclusão',
};

export const MODULES = [
  { key: 'dashboard', label: 'Dashboard', actions: ['ver'] },
  { key: 'colaboradores', label: 'Colaboradores', actions: ['ver', 'criar', 'editar', 'excluir'] },
  { key: 'gestores', label: 'Gestores', actions: ['ver', 'criar', 'editar', 'excluir'] },
  { key: 'matriz', label: 'Matriz de Competências', actions: ['ver', 'criar', 'editar', 'excluir'] },
  { key: 'radar', label: 'Parametrização do Radar', actions: ['ver', 'editar'] },
  { key: 'aderencia', label: 'Aderência por Cargo', actions: ['ver', 'editar'] },
  { key: 'disc', label: 'Relatório DISC', actions: ['ver', 'criar', 'excluir'] },
  { key: 'configuracoes', label: 'Configurações', actions: ['ver', 'criar', 'editar', 'excluir'] },
  { key: 'perfis', label: 'Perfis & Permissões', actions: ['ver', 'criar', 'editar', 'excluir'] },
  { key: 'usuarios', label: 'Usuários', actions: ['ver', 'criar', 'editar', 'excluir'] },
];

// Monta um objeto de permissões com o mesmo valor para todas as ações.
function build(value) {
  const p = {};
  for (const m of MODULES) {
    p[m.key] = {};
    for (const a of m.actions) p[m.key][a] = value;
  }
  return p;
}

export function fullPermissions() {
  return build(true);
}

export function emptyPermissions() {
  return build(false);
}

// Perfil de leitura: apenas "ver" habilitado onde a ação existir.
export function readOnlyPermissions() {
  const p = emptyPermissions();
  for (const m of MODULES) {
    if (m.actions.includes('ver')) p[m.key].ver = true;
  }
  return p;
}

// Normaliza/valida um objeto de permissões recebido do cliente,
// mantendo apenas chaves conhecidas.
export function sanitizePermissions(input) {
  const p = emptyPermissions();
  if (!input || typeof input !== 'object') return p;
  for (const m of MODULES) {
    const incoming = input[m.key] || {};
    for (const a of m.actions) {
      p[m.key][a] = !!incoming[a];
    }
  }
  return p;
}
