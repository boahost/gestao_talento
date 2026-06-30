import { Router } from 'express';
import { query } from '../database/pool.js';
import { can } from '../middleware/auth.js';

const router = Router();
const J = (v) => JSON.stringify(Array.isArray(v) ? v.map(Number) : []);

function present(row) {
  const equipe = row.equipe || [];
  return {
    id: row.id, nome: row.nome, email: row.email, area: row.area,
    status: row.status, equipe, equipe_count: equipe.length, vinculado: true,
  };
}

router.get('/', can('gestores', 'ver'), async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM gestores ORDER BY nome');
    const items = rows.map(present);
    res.json({
      total: items.length,
      ativos: items.filter((g) => g.status === 'ativo').length,
      inativos: items.filter((g) => g.status !== 'ativo').length,
      items,
    });
  } catch (e) { next(e); }
});

router.get('/:id', can('gestores', 'ver'), async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM gestores WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Gestor não encontrado.' });
    const g = present(rows[0]);
    let equipe_detalhe = [];
    if (g.equipe.length) {
      const ph = g.equipe.map(() => '?').join(',');
      const cols = await query(`SELECT id, nome FROM colaboradores WHERE id IN (${ph})`, g.equipe);
      equipe_detalhe = cols;
    }
    res.json({ ...g, equipe_detalhe });
  } catch (e) { next(e); }
});

router.post('/', can('gestores', 'criar'), async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.nome || !b.email) return res.status(400).json({ error: 'Nome e e-mail são obrigatórios.' });
    const r = await query(
      'INSERT INTO gestores (nome,email,area,equipe,status) VALUES (?,?,?,?,?)',
      [b.nome, b.email, b.area || '—', J(b.equipe), 'ativo']
    );
    const rows = await query('SELECT * FROM gestores WHERE id = ?', [r.insertId]);
    res.status(201).json(present(rows[0]));
  } catch (e) { next(e); }
});

router.put('/:id', can('gestores', 'editar'), async (req, res, next) => {
  try {
    const b = req.body || {};
    const exist = await query('SELECT id FROM gestores WHERE id = ?', [req.params.id]);
    if (!exist.length) return res.status(404).json({ error: 'Gestor não encontrado.' });
    await query(
      'UPDATE gestores SET nome=?, email=?, area=?, equipe=?, status=? WHERE id=?',
      [b.nome, b.email, b.area || '—', J(b.equipe), b.status || 'ativo', req.params.id]
    );
    const rows = await query('SELECT * FROM gestores WHERE id = ?', [req.params.id]);
    res.json(present(rows[0]));
  } catch (e) { next(e); }
});

router.patch('/:id/status', can('gestores', 'editar'), async (req, res, next) => {
  try {
    const rows = await query('SELECT status FROM gestores WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Gestor não encontrado.' });
    const novo = rows[0].status === 'ativo' ? 'inativo' : 'ativo';
    await query('UPDATE gestores SET status = ? WHERE id = ?', [novo, req.params.id]);
    const out = await query('SELECT * FROM gestores WHERE id = ?', [req.params.id]);
    res.json(present(out[0]));
  } catch (e) { next(e); }
});

router.delete('/:id', can('gestores', 'excluir'), async (req, res, next) => {
  try {
    const r = await query('DELETE FROM gestores WHERE id = ?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Gestor não encontrado.' });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
