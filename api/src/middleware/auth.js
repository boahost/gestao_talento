import jwt from 'jsonwebtoken';
import { query } from '../database/pool.js';
import { isSuperAdmin } from '../config/superadmins.js';

const SECRET = process.env.JWT_SECRET || 'loglab-gestao-talentos-cmmi5-secret';

export function signToken(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: '12h' });
}

// Carrega o usuário + perfil (com permissões) do banco.
export async function loadUserContext(userId) {
  const rows = await query(
    `SELECT u.id, u.nome, u.email, u.ativo, u.intranet,
            p.id AS perfil_id, p.nome AS perfil_nome, p.is_admin, p.permissoes
       FROM usuarios u
       LEFT JOIN perfis p ON p.id = u.perfil_id
      WHERE u.id = ? LIMIT 1`,
    [userId]
  );
  if (!rows.length) return null;
  const u = rows[0];
  // Super admin: sempre tratado como administrador (bypass de permissões).
  const isAdmin = !!u.is_admin || isSuperAdmin(u.email);
  let perfil = u.perfil_id ? { id: u.perfil_id, nome: u.perfil_nome } : null;
  if (isAdmin) perfil = { id: u.perfil_id || null, nome: 'Administrador' };
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    ativo: !!u.ativo,
    intranet: !!u.intranet,
    isAdmin,
    perfil,
    permissoes: u.permissoes || {},
  };
}

// Formata o contexto do usuário para resposta ao cliente.
export function userResponse(ctx) {
  return {
    id: ctx.id,
    nome: ctx.nome,
    email: ctx.email,
    isAdmin: ctx.isAdmin,
    intranet: ctx.intranet,
    perfil: ctx.perfil,
    perfil_nome: ctx.perfil?.nome || (ctx.isAdmin ? 'Administrador' : 'Sem perfil'),
    permissoes: ctx.permissoes,
  };
}

export async function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Não autenticado.' });
  let decoded;
  try {
    decoded = jwt.verify(token, SECRET);
  } catch {
    return res.status(401).json({ error: 'Sessão expirada ou inválida.' });
  }
  try {
    const ctx = await loadUserContext(decoded.id);
    if (!ctx) return res.status(401).json({ error: 'Usuário não encontrado.' });
    if (!ctx.ativo) return res.status(403).json({ error: 'Usuário desativado.' });
    req.user = ctx;
    next();
  } catch (e) {
    next(e);
  }
}

// Verifica se o usuário tem permissão para (modulo, acao). Admin tem bypass.
export function can(modulo, acao) {
  return (req, res, next) => {
    if (req.user?.isAdmin) return next();
    const perm = req.user?.permissoes?.[modulo];
    if (perm && perm[acao]) return next();
    return res.status(403).json({ error: `Sem permissão para ${acao} em ${modulo}.` });
  };
}

// Restringe a administradores (gestão de perfis/usuários sensível).
export function adminOnly(req, res, next) {
  if (!req.user?.isAdmin) return res.status(403).json({ error: 'Acesso restrito a administradores.' });
  next();
}
