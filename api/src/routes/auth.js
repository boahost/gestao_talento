import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../database/pool.js';
import { signToken, authRequired, loadUserContext, userResponse } from '../middleware/auth.js';
import { intranet } from '../config/intranet.js';
import { authenticateWithCredentials, authenticateWithAccessToken } from '../services/intranetAuth.js';

const router = Router();

function extractCreds(req) {
  const b = req.body || {};
  const identifier = String(b.email || b.username || '').trim();
  const password = b.senha || b.password || '';
  return { identifier, password };
}

// ---- Autenticação LOCAL (tabela usuarios, bcrypt) ----
async function loginLocal(req, res) {
  const { identifier, password } = extractCreds(req);
  if (!identifier || !password) return res.status(400).json({ error: 'Informe e-mail e senha.' });

  const rows = await query('SELECT id, senha, ativo FROM usuarios WHERE LOWER(email) = ? LIMIT 1', [identifier.toLowerCase()]);
  const u = rows[0];
  if (!u || !u.senha || !bcrypt.compareSync(password, u.senha)) {
    return res.status(401).json({ error: 'Credenciais inválidas.' });
  }
  if (!u.ativo) return res.status(403).json({ error: 'Usuário desativado.' });

  const ctx = await loadUserContext(u.id);
  const token = signToken({ id: ctx.id });
  return res.json({ token, user: userResponse(ctx) });
}

// ---- Autenticação SSO/Intranet ----
function respondIntranet(res, result) {
  if (!result || result.success !== true) {
    return res.status(result?.status || 401).json({ error: result?.message || 'Falha na autenticação.' });
  }
  return res.json({
    token: result.token,
    user: result.user,
    access_token: result.access_token ?? null,
    refresh_token: result.refresh_token ?? null,
    created: result.created ?? false,
  });
}

async function loginIntranet(req, res) {
  const { identifier, password } = extractCreds(req);
  if (!identifier || !password) return res.status(400).json({ error: 'Informe usuário e senha.' });
  const result = await authenticateWithCredentials(identifier, password);
  return respondIntranet(res, result);
}

// ---- Gateway: decide local x SSO ----
router.post('/login', async (req, res, next) => {
  try {
    if (intranet.localAuthEnabled) return await loginLocal(req, res);
    return await loginIntranet(req, res);
  } catch (e) { next(e); }
});

router.post('/intranet/login', async (req, res, next) => {
  try {
    if (intranet.localAuthEnabled) {
      return res.status(403).json({ error: 'Autenticação local habilitada. Utilize POST /api/auth/login.' });
    }
    return await loginIntranet(req, res);
  } catch (e) { next(e); }
});

router.post('/intranet/callback', async (req, res, next) => {
  try {
    const accessToken = req.body?.access_token;
    if (!accessToken) return res.status(400).json({ error: 'access_token é obrigatório.' });
    const result = await authenticateWithAccessToken(accessToken);
    return respondIntranet(res, result);
  } catch (e) { next(e); }
});

router.get('/intranet/config', (req, res) => {
  res.json({
    local_auth_enabled: intranet.localAuthEnabled,
    intranet_only: !intranet.localAuthEnabled,
    required_group: intranet.requiredGroup,
    login_url: intranet.loginUrl,
  });
});

// Retorna o usuário autenticado com perfil + permissões (refresh do front).
router.get('/me', authRequired, (req, res) => {
  res.json({ user: userResponse(req.user) });
});

export default router;
