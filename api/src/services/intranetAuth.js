// Serviço de autenticação SSO/Intranet (Keycloak), espelhando o IntranetAuthService do EXPENSE.
// Fluxos: credenciais (username/senha) e access_token (userinfo).
import { query } from '../database/pool.js';
import { signToken, loadUserContext, userResponse } from '../middleware/auth.js';
import { intranet } from '../config/intranet.js';
import { isSuperAdmin } from '../config/superadmins.js';

const failure = (message, status = 401) => ({ success: false, message, status });

// Em produção força https; mantém http apenas para localhost (mocks/testes).
function normalizeUrl(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(u.hostname)) {
      u.protocol = 'https:';
      return u.toString();
    }
    return url;
  } catch {
    return url;
  }
}

function base64UrlDecode(value) {
  const pad = value.length % 4;
  const padded = pad ? value + '='.repeat(4 - pad) : value;
  return Buffer.from(padded.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8');
}

function firstNonEmpty(values) {
  for (const v of values) {
    if (typeof v === 'string' && v.trim() !== '') return v.trim();
  }
  return null;
}

function isEmail(v) {
  return typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

function normalizeGroups(groups) {
  if (!Array.isArray(groups)) return [];
  return groups
    .map((g) => {
      if (typeof g === 'string') return g.trim();
      if (g && typeof g === 'object') return String(g.name || g.path || g.id || '').trim();
      return null;
    })
    .filter(Boolean);
}

function extractGroupsFromJwt(token) {
  const parts = String(token).split('.');
  if (parts.length < 2) return [];
  try {
    const payload = JSON.parse(base64UrlDecode(parts[1]));
    return normalizeGroups(payload?.groups || []);
  } catch {
    return [];
  }
}

function extractGroupsFromPayload(payload) {
  const usuario = payload.usuario && typeof payload.usuario === 'object' ? payload.usuario : {};
  const dados =
    payload.dadosCompletos && typeof payload.dadosCompletos === 'object'
      ? payload.dadosCompletos
      : usuario.dadosCompletos && typeof usuario.dadosCompletos === 'object'
        ? usuario.dadosCompletos
        : {};
  const candidates = [payload.groups, usuario.groups, usuario.grupos, dados.groups, dados.grupos];
  let groups = [];
  for (const c of candidates) groups = groups.concat(normalizeGroups(c));
  if (typeof payload.accessToken === 'string' && payload.accessToken) {
    groups = groups.concat(extractGroupsFromJwt(payload.accessToken));
  }
  return [...new Set(groups.filter(Boolean))];
}

function hasRequiredGroup(groups) {
  let allowed = intranet.allowedGroups;
  if (!allowed.length && intranet.requiredGroup) allowed = [intranet.requiredGroup];
  if (!allowed.length) return true; // sem restrição configurada
  return groups.some((g) => allowed.some((req) => g === req || g.endsWith(req)));
}

function extractIdentity(payload, loginUsername) {
  const usuario = payload.usuario && typeof payload.usuario === 'object' ? payload.usuario : {};
  const dados = payload.dadosCompletos && typeof payload.dadosCompletos === 'object' ? payload.dadosCompletos : {};
  const usuarioDados = usuario.dadosCompletos && typeof usuario.dadosCompletos === 'object' ? usuario.dadosCompletos : {};

  let email = firstNonEmpty([
    usuario.email, usuarioDados.email, dados.email,
    usuario.mail, usuarioDados.mail, dados.mail,
    isEmail(loginUsername) ? loginUsername : null,
  ]);

  const nome = firstNonEmpty([
    usuario.nome, usuario.name, usuarioDados.nome, usuarioDados.name,
    dados.nome, dados.name, usuario.given_name,
  ]);

  const username = firstNonEmpty([
    usuario.username, usuario.preferred_username,
    usuarioDados.username, usuarioDados.preferred_username,
    dados.username, loginUsername,
  ]);

  if (!email && isEmail(username)) email = username;

  return {
    email: email ? email.toLowerCase().trim() : null,
    nome: nome ? nome.trim() : null,
    username: username ? username.trim() : null,
  };
}

// Perfil padrão para novos usuários provisionados via SSO (primeiro não-admin ativo).
async function defaultPerfilId() {
  const rows = await query('SELECT id FROM perfis WHERE is_admin = 0 AND ativo = 1 ORDER BY id ASC LIMIT 1');
  return rows.length ? rows[0].id : null;
}

async function adminPerfilId() {
  const rows = await query('SELECT id FROM perfis WHERE is_admin = 1 ORDER BY id ASC LIMIT 1');
  return rows.length ? rows[0].id : null;
}

// Vincula (ou cria) usuário local a partir da identidade da Intranet.
async function resolveLocalUser(identity) {
  const email = identity.email;
  const sa = isSuperAdmin(email);
  const rows = await query('SELECT id, ativo FROM usuarios WHERE LOWER(email) = ? LIMIT 1', [email]);

  if (rows.length) {
    const u = rows[0];
    if (!u.ativo) return { error: failure('Usuário desativado. Contate o administrador.', 403) };
    if (sa) {
      // Super admin: reforça o perfil Administrador a cada login.
      const adminId = await adminPerfilId();
      await query('UPDATE usuarios SET intranet = 1, perfil_id = ?, nome = COALESCE(NULLIF(?, \'\'), nome) WHERE id = ?', [adminId, identity.nome || '', u.id]);
    } else {
      await query('UPDATE usuarios SET intranet = 1, nome = COALESCE(NULLIF(?, \'\'), nome) WHERE id = ?', [identity.nome || '', u.id]);
    }
    return { id: u.id, created: false };
  }

  // Super admin entra como Administrador; demais com o perfil padrão (igual EXPENSE).
  const perfilId = sa ? await adminPerfilId() : await defaultPerfilId();
  const ins = await query(
    'INSERT INTO usuarios (nome, email, senha, perfil_id, ativo, intranet) VALUES (?,?,?,?,1,1)',
    [identity.nome || email, email, null, perfilId]
  );
  return { id: ins.insertId, created: true };
}

async function processIntranetPayload(payload, loginUsername) {
  const groups = extractGroupsFromPayload(payload);
  if (!hasRequiredGroup(groups)) {
    return failure('Usuário sem permissão de acesso ao Gestão de Talentos.', 403);
  }

  const identity = extractIdentity(payload, loginUsername);
  if (!identity.email) {
    return failure('Não foi possível identificar o e-mail do usuário na Intranet.');
  }

  const resolved = await resolveLocalUser(identity);
  if (resolved.error) return resolved.error;

  const ctx = await loadUserContext(resolved.id);
  const token = signToken({ id: ctx.id });

  return {
    success: true,
    user: userResponse(ctx),
    token,
    access_token: payload.accessToken || null,
    refresh_token: payload.refreshToken || null,
    created: resolved.created,
  };
}

// ---- Fluxo 1: credenciais (username + senha) → microsserviço ----
export async function authenticateWithCredentials(username, password) {
  if (!intranet.loginUrl) return failure('Serviço de autenticação da Intranet não configurado.');

  let response;
  try {
    response = await fetch(normalizeUrl(intranet.loginUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ username, password }),
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    console.error('Falha ao autenticar na Intranet:', e.message);
    return failure('Não foi possível autenticar na Intranet. Tente novamente.');
  }

  let payload = null;
  try { payload = await response.json(); } catch { /* corpo inválido */ }
  if (!payload || typeof payload !== 'object') {
    return failure('Resposta inválida do serviço de autenticação.');
  }

  if (!response.ok || payload.sucesso === false) {
    return failure(payload.mensagem || payload.message || 'Usuário ou senha incorretos.', response.ok ? 401 : response.status);
  }

  return processIntranetPayload(payload, username);
}

// ---- Fluxo 2: access_token → userinfo ----
export async function authenticateWithAccessToken(accessToken) {
  if (!intranet.userinfoUrl) return failure('Serviço de validação de token não configurado.');

  let response;
  try {
    response = await fetch(intranet.userinfoUrl, {
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    console.error('Falha ao validar token da Intranet:', e.message);
    return failure('Não foi possível validar o token da Intranet.');
  }

  if (!response.ok) return failure('Token inválido ou expirado.');

  let userinfo = null;
  try { userinfo = await response.json(); } catch { /* inválido */ }
  if (!userinfo || typeof userinfo !== 'object') {
    return failure('Resposta inválida do serviço de autenticação.');
  }

  const payload = { accessToken, usuario: userinfo, dadosCompletos: userinfo, groups: userinfo.groups || [] };
  const username = userinfo.preferred_username || userinfo.username || userinfo.email || null;
  return processIntranetPayload(payload, typeof username === 'string' ? username : null);
}
