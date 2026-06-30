import { Router } from 'express';
import { query } from '../database/pool.js';
import { can } from '../middleware/auth.js';

const router = Router();
const J = (v) => JSON.stringify(Array.isArray(v) ? v : []);

function present(row) {
  return {
    id: row.id,
    nome: row.nome,
    email: row.email,
    celular: row.celular,
    cargo_id: row.cargo_id,
    cargo_nome: row.cargo_nome || null,
    senioridade: row.senioridade,
    area: row.area,
    data_admissao: row.data_admissao,
    certificacoes: row.certificacoes || [],
    formacoes: row.formacoes || [],
    status: row.status,
  };
}

const SELECT = `SELECT c.*, cg.nome AS cargo_nome FROM colaboradores c LEFT JOIN cargos cg ON cg.id = c.cargo_id`;

router.get('/', can('colaboradores', 'ver'), async (req, res, next) => {
  try {
    const { status, q } = req.query;
    const where = [];
    const params = [];
    if (status && status !== 'todos') { where.push('c.status = ?'); params.push(status); }
    if (q) { where.push('(c.nome LIKE ? OR cg.nome LIKE ? OR c.email LIKE ?)'); const t = `%${q}%`; params.push(t, t, t); }
    const sql = `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY c.nome`;
    const rows = await query(sql, params);
    res.json(rows.map(present));
  } catch (e) { next(e); }
});

router.get('/:id', can('colaboradores', 'ver'), async (req, res, next) => {
  try {
    const rows = await query(`${SELECT} WHERE c.id = ? LIMIT 1`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Colaborador não encontrado.' });
    res.json(present(rows[0]));
  } catch (e) { next(e); }
});

router.post('/', can('colaboradores', 'criar'), async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.nome || !b.email) return res.status(400).json({ error: 'Nome e e-mail são obrigatórios.' });
    const dup = await query('SELECT id FROM colaboradores WHERE LOWER(email) = ? LIMIT 1', [String(b.email).toLowerCase()]);
    if (dup.length) return res.status(409).json({ error: 'Já existe colaborador com este e-mail.' });
    const status = b.cargo_id ? 'ativo' : (b.status || 'inativo');
    const r = await query(
      `INSERT INTO colaboradores (nome,email,celular,cargo_id,senioridade,area,data_admissao,certificacoes,formacoes,status)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [b.nome, b.email, b.celular || '', b.cargo_id || null, b.senioridade || '—', b.area || '—',
       b.data_admissao || null, J(b.certificacoes), J(b.formacoes), status]
    );
    const rows = await query(`${SELECT} WHERE c.id = ?`, [r.insertId]);
    res.status(201).json(present(rows[0]));
  } catch (e) { next(e); }
});

router.put('/:id', can('colaboradores', 'editar'), async (req, res, next) => {
  try {
    const b = req.body || {};
    const exist = await query('SELECT id FROM colaboradores WHERE id = ?', [req.params.id]);
    if (!exist.length) return res.status(404).json({ error: 'Colaborador não encontrado.' });
    await query(
      `UPDATE colaboradores SET nome=?, email=?, celular=?, cargo_id=?, senioridade=?, area=?, data_admissao=?, certificacoes=?, formacoes=?, status=? WHERE id=?`,
      [b.nome, b.email, b.celular || '', b.cargo_id || null, b.senioridade || '—', b.area || '—',
       b.data_admissao || null, J(b.certificacoes), J(b.formacoes), b.status || 'inativo', req.params.id]
    );
    const rows = await query(`${SELECT} WHERE c.id = ?`, [req.params.id]);
    res.json(present(rows[0]));
  } catch (e) { next(e); }
});

router.patch('/:id/status', can('colaboradores', 'editar'), async (req, res, next) => {
  try {
    const rows = await query('SELECT status FROM colaboradores WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Colaborador não encontrado.' });
    const novo = rows[0].status === 'ativo' ? 'inativo' : 'ativo';
    await query('UPDATE colaboradores SET status = ? WHERE id = ?', [novo, req.params.id]);
    const out = await query(`${SELECT} WHERE c.id = ?`, [req.params.id]);
    res.json(present(out[0]));
  } catch (e) { next(e); }
});

router.delete('/:id', can('colaboradores', 'excluir'), async (req, res, next) => {
  try {
    const r = await query('DELETE FROM colaboradores WHERE id = ?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Colaborador não encontrado.' });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
