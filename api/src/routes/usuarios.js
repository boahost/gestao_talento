import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../database/pool.js';
import { can } from '../middleware/auth.js';

const router = Router();

const SELECT = `SELECT u.id, u.nome, u.email, u.perfil_id, u.ativo, u.intranet, p.nome AS perfil_nome, p.is_admin
                  FROM usuarios u LEFT JOIN perfis p ON p.id = u.perfil_id`;

function present(row) {
  return {
    id: row.id, nome: row.nome, email: row.email,
    perfil_id: row.perfil_id, perfil_nome: row.perfil_nome || 'Sem perfil',
    is_admin: !!row.is_admin, ativo: !!row.ativo, intranet: !!row.intranet,
  };
}

router.get('/', can('usuarios', 'ver'), async (req, res, next) => {
  try {
    const rows = await query(`${SELECT} ORDER BY u.nome`);
    res.json(rows.map(present));
  } catch (e) { next(e); }
});

router.get('/:id', can('usuarios', 'ver'), async (req, res, next) => {
  try {
    const rows = await query(`${SELECT} WHERE u.id = ?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Usuário não encontrado.' });
    res.json(present(rows[0]));
  } catch (e) { next(e); }
});

router.post('/', can('usuarios', 'criar'), async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.nome || !b.email) return res.status(400).json({ error: 'Nome e e-mail são obrigatórios.' });
    if (!b.senha || String(b.senha).length < 6) return res.status(400).json({ error: 'Senha mínima de 6 caracteres.' });
    const dup = await query('SELECT id FROM usuarios WHERE LOWER(email) = ? LIMIT 1', [String(b.email).toLowerCase()]);
    if (dup.length) return res.status(409).json({ error: 'Já existe usuário com este e-mail.' });
    const r = await query(
      'INSERT INTO usuarios (nome, email, senha, perfil_id, ativo, telefone) VALUES (?,?,?,?,?,?)',
      [b.nome, b.email, bcrypt.hashSync(b.senha, 8), b.perfil_id || null, b.ativo === false ? 0 : 1, b.telefone || null]
    );
    const rows = await query(`${SELECT} WHERE u.id = ?`, [r.insertId]);
    res.status(201).json(present(rows[0]));
  } catch (e) { next(e); }
});

router.put('/:id', can('usuarios', 'editar'), async (req, res, next) => {
  try {
    const b = req.body || {};
    const exist = await query('SELECT id FROM usuarios WHERE id = ?', [req.params.id]);
    if (!exist.length) return res.status(404).json({ error: 'Usuário não encontrado.' });
    await query(
      'UPDATE usuarios SET nome = ?, email = ?, perfil_id = ?, ativo = ?, telefone = ? WHERE id = ?',
      [b.nome, b.email, b.perfil_id || null, b.ativo === false ? 0 : 1, b.telefone || null, req.params.id]
    );
    if (b.senha) {
      if (String(b.senha).length < 6) return res.status(400).json({ error: 'Senha mínima de 6 caracteres.' });
      await query('UPDATE usuarios SET senha = ? WHERE id = ?', [bcrypt.hashSync(b.senha, 8), req.params.id]);
    }
    const rows = await query(`${SELECT} WHERE u.id = ?`, [req.params.id]);
    res.json(present(rows[0]));
  } catch (e) { next(e); }
});

router.patch('/:id/status', can('usuarios', 'editar'), async (req, res, next) => {
  try {
    if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'Você não pode desativar a própria conta.' });
    const rows = await query('SELECT ativo FROM usuarios WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Usuário não encontrado.' });
    const novo = rows[0].ativo ? 0 : 1;
    await query('UPDATE usuarios SET ativo = ? WHERE id = ?', [novo, req.params.id]);
    res.json({ id: Number(req.params.id), ativo: !!novo });
  } catch (e) { next(e); }
});

router.delete('/:id', can('usuarios', 'excluir'), async (req, res, next) => {
  try {
    if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'Você não pode excluir a própria conta.' });
    const r = await query('DELETE FROM usuarios WHERE id = ?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Usuário não encontrado.' });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
