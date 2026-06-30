import { Router } from 'express';
import { query } from '../database/pool.js';
import { can } from '../middleware/auth.js';

const router = Router();

async function getSelection(cargoId) {
  const rows = await query('SELECT hard, soft FROM radar WHERE cargo_id = ?', [cargoId]);
  if (rows.length) return { hard: rows[0].hard || [], soft: rows[0].soft || [] };
  return { hard: [], soft: [] };
}

router.get('/:cargoId', can('radar', 'ver'), async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM cargos WHERE id = ?', [req.params.cargoId]);
    if (!rows.length) return res.status(404).json({ error: 'Cargo não encontrado.' });
    const cargo = rows[0];
    let sel = await getSelection(cargo.id);
    // Sem registro de radar → considera todas as skills marcadas.
    const hardSkills = cargo.hard_skills || [];
    const softSkills = cargo.soft_skills || [];
    if (!(await query('SELECT cargo_id FROM radar WHERE cargo_id = ?', [cargo.id])).length) {
      sel = { hard: hardSkills.map((s) => s.nome), soft: softSkills.map((s) => s.nome) };
    }
    const hard = hardSkills.map((s) => ({ ...s, no_radar: sel.hard.includes(s.nome) }));
    const soft = softSkills.map((s) => ({ ...s, no_radar: sel.soft.includes(s.nome) }));
    res.json({
      cargo: { id: cargo.id, nome: cargo.nome, grupo_hierarquico: cargo.grupo_hierarquico },
      hard_skills: hard,
      soft_skills: soft,
      hard_no_radar: hard.filter((s) => s.no_radar).length,
      soft_no_radar: soft.filter((s) => s.no_radar).length,
      dimensoes_ativas: [...hard, ...soft].filter((s) => s.no_radar).map((s) => s.nome),
    });
  } catch (e) { next(e); }
});

router.put('/:cargoId', can('radar', 'editar'), async (req, res, next) => {
  try {
    const exist = await query('SELECT id FROM cargos WHERE id = ?', [req.params.cargoId]);
    if (!exist.length) return res.status(404).json({ error: 'Cargo não encontrado.' });
    const hard = Array.isArray(req.body?.hard) ? req.body.hard : [];
    const soft = Array.isArray(req.body?.soft) ? req.body.soft : [];
    await query(
      'INSERT INTO radar (cargo_id, hard, soft) VALUES (?,?,?) ON DUPLICATE KEY UPDATE hard=VALUES(hard), soft=VALUES(soft)',
      [req.params.cargoId, JSON.stringify(hard), JSON.stringify(soft)]
    );
    res.json({ ok: true, cargoId: Number(req.params.cargoId), hard, soft });
  } catch (e) { next(e); }
});

export default router;
