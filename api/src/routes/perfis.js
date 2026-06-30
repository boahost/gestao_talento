import { Router } from 'express';
import { query } from '../database/pool.js';
import { can } from '../middleware/auth.js';
import { MODULES, ACOES, sanitizePermissions, fullPermissions } from '../permissions.js';

const router = Router();

function present(row) {
  return {
    id: row.id,
    nome: row.nome,
    descricao: row.descricao,
    is_admin: !!row.is_admin,
    ativo: !!row.ativo,
    permissoes: row.is_admin ? fullPermissions() : (row.permissoes || {}),
  };
}

// Taxonomia de módulos/ações para montar a matriz no frontend.
router.get('/meta/modulos', can('perfis', 'ver'), (req, res) => {
  res.json({ modules: MODULES, acoes: ACOES });
});

router.get('/', can('perfis', 'ver'), async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT p.*, (SELECT COUNT(*) FROM usuarios u WHERE u.perfil_id = p.id) AS usuarios_count
         FROM perfis p ORDER BY p.is_admin DESC, p.nome`
    );
    res.json(rows.map((r) => ({ ...present(r), usuarios_count: Number(r.usuarios_count) })));
  } catch (e) { next(e); }
});

router.get('/:id', can('perfis', 'ver'), async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM perfis WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Perfil não encontrado.' });
    res.json(present(rows[0]));
  } catch (e) { next(e); }
});

router.post('/', can('perfis', 'criar'), async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.nome || !b.nome.trim()) return res.status(400).json({ error: 'Nome do perfil é obrigatório.' });
    const permissoes = sanitizePermissions(b.permissoes);
    const r = await query(
      'INSERT INTO perfis (nome, descricao, is_admin, permissoes, ativo) VALUES (?,?,0,?,1)',
      [b.nome.trim(), b.descricao || null, JSON.stringify(permissoes)]
    );
    const rows = await query('SELECT * FROM perfis WHERE id = ?', [r.insertId]);
    res.status(201).json(present(rows[0]));
  } catch (e) { next(e); }
});

router.put('/:id', can('perfis', 'editar'), async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM perfis WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Perfil não encontrado.' });
    if (rows[0].is_admin) return res.status(400).json({ error: 'O perfil Administrador não pode ser editado (acesso total).' });
    const b = req.body || {};
    const permissoes = b.permissoes !== undefined ? sanitizePermissions(b.permissoes) : (rows[0].permissoes || {});
    await query(
      'UPDATE perfis SET nome = ?, descricao = ?, permissoes = ? WHERE id = ?',
      [b.nome?.trim() || rows[0].nome, b.descricao ?? rows[0].descricao, JSON.stringify(permissoes), req.params.id]
    );
    const out = await query('SELECT * FROM perfis WHERE id = ?', [req.params.id]);
    res.json(present(out[0]));
  } catch (e) { next(e); }
});

router.patch('/:id/toggle', can('perfis', 'editar'), async (req, res, next) => {
  try {
    const rows = await query('SELECT is_admin, ativo FROM perfis WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Perfil não encontrado.' });
    if (rows[0].is_admin) return res.status(400).json({ error: 'O perfil Administrador não pode ser desativado.' });
    const novo = rows[0].ativo ? 0 : 1;
    await query('UPDATE perfis SET ativo = ? WHERE id = ?', [novo, req.params.id]);
    res.json({ id: Number(req.params.id), ativo: !!novo });
  } catch (e) { next(e); }
});

router.delete('/:id', can('perfis', 'excluir'), async (req, res, next) => {
  try {
    const rows = await query('SELECT is_admin FROM perfis WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Perfil não encontrado.' });
    if (rows[0].is_admin) return res.status(400).json({ error: 'O perfil Administrador não pode ser excluído.' });
    const [{ usados }] = await query('SELECT COUNT(*) AS usados FROM usuarios WHERE perfil_id = ?', [req.params.id]);
    if (Number(usados) > 0) return res.status(409).json({ error: `Perfil em uso por ${usados} usuário(s). Reatribua antes de excluir.` });
    await query('DELETE FROM perfis WHERE id = ?', [req.params.id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
