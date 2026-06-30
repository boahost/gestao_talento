import { Router } from 'express';
import { query } from '../database/pool.js';
import { can } from '../middleware/auth.js';

const router = Router();
const J = (v) => JSON.stringify(Array.isArray(v) ? v : []);

function normalizeSkills(arr) {
  return (arr || []).map((s) => ({
    nome: s.nome || s.skill || '',
    nivel: Number(s.nivel) || 1,
    peso: Number(s.peso) || 1,
  })).filter((s) => s.nome);
}

function present(row) {
  return {
    id: row.id,
    nome: row.nome,
    grupo_hierarquico: row.grupo_hierarquico,
    cargo_linha: row.cargo_linha,
    cargo_funcao: row.cargo_funcao,
    senioridade: row.senioridade,
    objetivo: row.objetivo,
    responsabilidades: row.responsabilidades || [],
    hard_skills: row.hard_skills || [],
    soft_skills: row.soft_skills || [],
    certificacoes: row.certificacoes || [],
    formacoes: row.formacoes || [],
    ativo: !!row.ativo,
  };
}

router.get('/', can('matriz', 'ver'), async (req, res, next) => {
  try {
    const { q, grupo, cargo_linha, cargo_funcao } = req.query;
    const where = [];
    const params = [];
    if (grupo && grupo !== 'Todos') { where.push('grupo_hierarquico = ?'); params.push(grupo); }
    if (cargo_linha && cargo_linha !== 'Todos') { where.push('cargo_linha = ?'); params.push(cargo_linha); }
    if (cargo_funcao && cargo_funcao !== 'Todos') { where.push('cargo_funcao = ?'); params.push(cargo_funcao); }
    if (q) { where.push('nome LIKE ?'); params.push(`%${q}%`); }
    const rows = await query(`SELECT * FROM cargos ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY nome`, params);
    const [{ total }] = await query('SELECT COUNT(*) AS total FROM cargos');
    const [{ ativos }] = await query('SELECT COUNT(*) AS ativos FROM cargos WHERE ativo = 1');
    const [{ linhas }] = await query('SELECT COUNT(DISTINCT cargo_linha) AS linhas FROM cargos WHERE cargo_linha IS NOT NULL AND cargo_linha <> ""');
    res.json({ total: Number(total), ativos: Number(ativos), cargos_linha: Number(linhas), items: rows.map(present) });
  } catch (e) { next(e); }
});

router.get('/:id', can('matriz', 'ver'), async (req, res, next) => {
  try {
    const rows = await query('SELECT * FROM cargos WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Cargo não encontrado.' });
    res.json(present(rows[0]));
  } catch (e) { next(e); }
});

router.post('/', can('matriz', 'criar'), async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.nome) return res.status(400).json({ error: 'Nome do cargo é obrigatório.' });
    const hard = normalizeSkills(b.hard_skills);
    const soft = normalizeSkills(b.soft_skills);
    const r = await query(
      `INSERT INTO cargos (nome,grupo_hierarquico,cargo_linha,cargo_funcao,senioridade,objetivo,responsabilidades,hard_skills,soft_skills,certificacoes,formacoes,ativo)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,1)`,
      [b.nome, b.grupo_hierarquico || '', b.cargo_linha || '', b.cargo_funcao || '', b.senioridade || 'Não se aplica',
       b.objetivo || '', J(b.responsabilidades), J(hard), J(soft), J(b.certificacoes), J(b.formacoes)]
    );
    // Inicializa radar com todas as skills marcadas.
    await query('INSERT INTO radar (cargo_id, hard, soft) VALUES (?,?,?)',
      [r.insertId, JSON.stringify(hard.map((s) => s.nome)), JSON.stringify(soft.map((s) => s.nome))]);
    const rows = await query('SELECT * FROM cargos WHERE id = ?', [r.insertId]);
    res.status(201).json(present(rows[0]));
  } catch (e) { next(e); }
});

router.put('/:id', can('matriz', 'editar'), async (req, res, next) => {
  try {
    const b = req.body || {};
    const exist = await query('SELECT id FROM cargos WHERE id = ?', [req.params.id]);
    if (!exist.length) return res.status(404).json({ error: 'Cargo não encontrado.' });
    await query(
      `UPDATE cargos SET nome=?, grupo_hierarquico=?, cargo_linha=?, cargo_funcao=?, senioridade=?, objetivo=?, responsabilidades=?, hard_skills=?, soft_skills=?, certificacoes=?, formacoes=?, ativo=? WHERE id=?`,
      [b.nome, b.grupo_hierarquico || '', b.cargo_linha || '', b.cargo_funcao || '', b.senioridade || 'Não se aplica',
       b.objetivo || '', J(b.responsabilidades), J(normalizeSkills(b.hard_skills)), J(normalizeSkills(b.soft_skills)),
       J(b.certificacoes), J(b.formacoes), b.ativo === false ? 0 : 1, req.params.id]
    );
    const rows = await query('SELECT * FROM cargos WHERE id = ?', [req.params.id]);
    res.json(present(rows[0]));
  } catch (e) { next(e); }
});

router.delete('/:id', can('matriz', 'excluir'), async (req, res, next) => {
  try {
    const r = await query('DELETE FROM cargos WHERE id = ?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Cargo não encontrado.' });
    await query('DELETE FROM radar WHERE cargo_id = ?', [req.params.id]);
    res.status(204).end();
  } catch (e) { next(e); }
});

export default router;
