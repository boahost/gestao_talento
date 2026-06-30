import { Router } from 'express';
import { query } from '../database/pool.js';
import { can } from '../middleware/auth.js';

const router = Router();

const TIPOS = {
  'grupos-hierarquicos': 'grupos_hierarquicos',
  'cargos-linha': 'cargos_linha',
  'cargos-funcao': 'cargos_funcao',
  'senioridade': 'senioridade',
  'hard-skills': 'hard_skills',
  'soft-skills': 'soft_skills',
  'certificacoes': 'certificacoes',
  'formacoes': 'formacoes',
};

const META = {
  grupos_hierarquicos: { titulo: 'Grupos Hierárquicos', sub: 'Estrutura hierárquica usada na Matriz e nos filtros.', ordenavel: false },
  cargos_linha: { titulo: 'Cargos-Linha', sub: 'Trilhas de carreira (linhas funcionais).', ordenavel: false },
  cargos_funcao: { titulo: 'Cargos-Função', sub: 'Funções desempenhadas nos cargos.', ordenavel: false },
  senioridade: { titulo: 'Níveis de Senioridade', sub: 'Arraste os itens para definir a ordem de exibição.', ordenavel: true },
  hard_skills: { titulo: 'Hard Skills', sub: 'Competências técnicas disponíveis para a Matriz.', ordenavel: false },
  soft_skills: { titulo: 'Soft Skills', sub: 'Competências comportamentais disponíveis para a Matriz.', ordenavel: false },
  certificacoes: { titulo: 'Certificações', sub: 'Certificações disponíveis para a Matriz.', ordenavel: false },
  formacoes: { titulo: 'Formações / Qualificações', sub: 'Formações disponíveis para a Matriz.', ordenavel: false },
};

function resolveKey(req, res) {
  const key = TIPOS[req.params.tipo];
  if (!key) { res.status(404).json({ error: 'Catálogo inexistente.' }); return null; }
  return key;
}

router.get('/:tipo', can('configuracoes', 'ver'), async (req, res, next) => {
  try {
    const key = resolveKey(req, res); if (!key) return;
    const items = await query('SELECT id, nome, ativo, ordem FROM catalogos WHERE tipo = ? ORDER BY ordem, nome', [key]);
    const norm = items.map((i) => ({ ...i, ativo: !!i.ativo }));
    res.json({ tipo: req.params.tipo, meta: META[key], ativos: norm.filter((i) => i.ativo).length, items: norm });
  } catch (e) { next(e); }
});

router.post('/:tipo', can('configuracoes', 'criar'), async (req, res, next) => {
  try {
    const key = resolveKey(req, res); if (!key) return;
    const nome = (req.body?.nome || '').trim();
    if (!nome) return res.status(400).json({ error: 'Informe o nome do item.' });
    const dup = await query('SELECT id FROM catalogos WHERE tipo = ? AND LOWER(nome) = ? LIMIT 1', [key, nome.toLowerCase()]);
    if (dup.length) return res.status(409).json({ error: 'Item já cadastrado.' });
    const [{ ordem }] = await query('SELECT COALESCE(MAX(ordem)+1,0) AS ordem FROM catalogos WHERE tipo = ?', [key]);
    const r = await query('INSERT INTO catalogos (tipo, nome, ativo, ordem) VALUES (?,?,1,?)', [key, nome, ordem]);
    res.status(201).json({ id: r.insertId, nome, ativo: true, ordem });
  } catch (e) { next(e); }
});

router.put('/:tipo/:id', can('configuracoes', 'editar'), async (req, res, next) => {
  try {
    const key = resolveKey(req, res); if (!key) return;
    const exist = await query('SELECT id FROM catalogos WHERE id = ? AND tipo = ?', [req.params.id, key]);
    if (!exist.length) return res.status(404).json({ error: 'Item não encontrado.' });
    const fields = [];
    const params = [];
    if (req.body?.nome !== undefined) { fields.push('nome = ?'); params.push(String(req.body.nome).trim()); }
    if (req.body?.ativo !== undefined) { fields.push('ativo = ?'); params.push(req.body.ativo ? 1 : 0); }
    if (fields.length) { params.push(req.params.id); await query(`UPDATE catalogos SET ${fields.join(', ')} WHERE id = ?`, params); }
    const rows = await query('SELECT id, nome, ativo, ordem FROM catalogos WHERE id = ?', [req.params.id]);
    res.json({ ...rows[0], ativo: !!rows[0].ativo });
  } catch (e) { next(e); }
});

router.patch('/:tipo/:id/toggle', can('configuracoes', 'editar'), async (req, res, next) => {
  try {
    const key = resolveKey(req, res); if (!key) return;
    const rows = await query('SELECT ativo FROM catalogos WHERE id = ? AND tipo = ?', [req.params.id, key]);
    if (!rows.length) return res.status(404).json({ error: 'Item não encontrado.' });
    const novo = rows[0].ativo ? 0 : 1;
    await query('UPDATE catalogos SET ativo = ? WHERE id = ?', [novo, req.params.id]);
    res.json({ id: Number(req.params.id), ativo: !!novo });
  } catch (e) { next(e); }
});

router.patch('/:tipo/reorder', can('configuracoes', 'editar'), async (req, res, next) => {
  try {
    const key = resolveKey(req, res); if (!key) return;
    const order = req.body?.order || [];
    for (let i = 0; i < order.length; i++) {
      await query('UPDATE catalogos SET ordem = ? WHERE id = ? AND tipo = ?', [i, order[i], key]);
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default router;
