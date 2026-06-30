import { Router } from 'express';
import { query } from '../database/pool.js';
import { can } from '../middleware/auth.js';

const router = Router();

function perfilDISC({ D, I, S, C }) {
  const fatores = [['Dominância', D], ['Influência', I], ['Estabilidade', S], ['Conformidade', C]];
  fatores.sort((a, b) => b[1] - a[1]);
  return `${fatores[0][0]} / ${fatores[1][0]}`;
}

router.get('/', can('disc', 'ver'), async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT d.colaborador_id, c.nome, cg.nome AS cargo_nome, COUNT(*) AS total_registros
         FROM disc d
         JOIN colaboradores c ON c.id = d.colaborador_id
         LEFT JOIN cargos cg ON cg.id = c.cargo_id
        GROUP BY d.colaborador_id, c.nome, cg.nome
        ORDER BY c.nome`
    );
    res.json(rows.map((r) => ({
      colaborador_id: r.colaborador_id,
      nome: r.nome,
      cargo_nome: r.cargo_nome || '—',
      total_registros: Number(r.total_registros),
    })));
  } catch (e) { next(e); }
});

router.get('/:colaboradorId', can('disc', 'ver'), async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM disc WHERE colaborador_id = ? ORDER BY data DESC, id DESC', [req.params.colaboradorId]);
    res.json(rows.map((r) => ({ ...r, perfil: perfilDISC(r) })));
  } catch (e) { next(e); }
});

router.post('/', can('disc', 'criar'), async (req, res, next) => {
  try {
    const b = req.body || {};
    const cid = Number(b.colaborador_id);
    if (!cid) return res.status(400).json({ error: 'Selecione o colaborador.' });
    const clamp = (n) => Math.max(0, Math.min(40, Number(n) || 0));
    const data = b.data || new Date().toISOString().slice(0, 10);
    const reg = { D: clamp(b.D), I: clamp(b.I), S: clamp(b.S), C: clamp(b.C) };
    const r = await query('INSERT INTO disc (colaborador_id, data, D, I, S, C) VALUES (?,?,?,?,?,?)',
      [cid, data, reg.D, reg.I, reg.S, reg.C]);
    res.status(201).json({ id: r.insertId, colaborador_id: cid, data, ...reg, perfil: perfilDISC(reg) });
  } catch (e) { next(e); }
});

router.delete('/:id', can('disc', 'excluir'), async (req, res, next) => {
  try {
    const r = await query('DELETE FROM disc WHERE id = ?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Registro não encontrado.' });
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
