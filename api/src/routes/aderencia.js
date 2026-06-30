import { Router } from 'express';
import { query } from '../database/pool.js';
import { can } from '../middleware/auth.js';

const router = Router();

function scoreDimensao(skillsEsperadas, avaliadas, selecionadas, tipo) {
  const itens = skillsEsperadas
    .filter((s) => selecionadas.includes(s.nome))
    .map((s) => {
      const nivelAvaliado = Number(avaliadas?.[s.nome] ?? 0);
      const aderencia = s.nivel > 0 ? Math.min(nivelAvaliado / s.nivel, 1) : 0;
      return {
        nome: s.nome, tipo, esperado: s.nivel, avaliado: nivelAvaliado, peso: s.peso,
        aderencia: Math.round(aderencia * 100), gap: nivelAvaliado - s.nivel,
      };
    });
  const somaPeso = itens.reduce((a, i) => a + i.peso, 0) || 1;
  const score = Math.round(itens.reduce((a, i) => a + i.aderencia * i.peso, 0) / somaPeso);
  return { itens, score };
}

// Detalhe curricular: lista esperada com flag "possui".
function curricularDetalhe(esperados, possuidos) {
  const tem = new Set((possuidos || []).map((x) => String(x).toLowerCase()));
  const itens = (esperados || []).map((nome) => ({ nome, possui: tem.has(String(nome).toLowerCase()) }));
  const faltando = itens.filter((i) => !i.possui).length;
  const score = itens.length ? Math.round((itens.filter((i) => i.possui).length / itens.length) * 100) : 100;
  return { itens, faltando, score };
}

function classificar(isc) {
  if (isc >= 90) return { faixa: '90–100%', label: 'Sênior — Excelente', cor: 'verde' };
  if (isc >= 70) return { faixa: '70–89%', label: 'Pleno — Boa (ajustável)', cor: 'azul' };
  if (isc >= 50) return { faixa: '50–69%', label: 'Junior — Mínima (riscos)', cor: 'ouro' };
  return { faixa: '< 50%', label: 'Baixa (gap relevante)', cor: 'vermelho' };
}

function tempoServico(dataAdmissao) {
  if (!dataAdmissao) return null;
  const start = new Date(dataAdmissao);
  const now = new Date();
  if (isNaN(start)) return null;
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (now.getDate() < start.getDate()) months--;
  if (months < 0) return null;
  const y = Math.floor(months / 12), m = months % 12;
  const p = [];
  if (y) p.push(`${y} ${y === 1 ? 'ano' : 'anos'}`);
  if (m || !y) p.push(`${m} ${m === 1 ? 'mês' : 'meses'}`);
  return p.join(' e ');
}

router.get('/:colaboradorId', can('aderencia', 'ver'), async (req, res, next) => {
  try {
    const colabs = await query('SELECT * FROM colaboradores WHERE id = ?', [req.params.colaboradorId]);
    if (!colabs.length) return res.status(404).json({ error: 'Colaborador não encontrado.' });
    const colab = colabs[0];
    if (!colab.cargo_id) return res.json({ colaborador: { id: colab.id, nome: colab.nome }, semCargo: true });

    const cargos = await query('SELECT * FROM cargos WHERE id = ?', [colab.cargo_id]);
    const cargo = cargos[0];
    const hardSkills = cargo.hard_skills || [];
    const softSkills = cargo.soft_skills || [];

    const radarRows = await query('SELECT hard, soft FROM radar WHERE cargo_id = ?', [cargo.id]);
    const radar = radarRows.length
      ? { hard: radarRows[0].hard || [], soft: radarRows[0].soft || [] }
      : { hard: hardSkills.map((s) => s.nome), soft: softSkills.map((s) => s.nome) };

    const avalRows = await query('SELECT hard, soft FROM avaliacoes WHERE colaborador_id = ?', [colab.id]);
    const avaliadoManual = avalRows.length > 0;
    const aval = avalRows.length ? { hard: avalRows[0].hard || {}, soft: avalRows[0].soft || {} } : { hard: {}, soft: {} };

    const tecnico = scoreDimensao(hardSkills, aval.hard, radar.hard, 'Hard');
    const comportamental = scoreDimensao(softSkills, aval.soft, radar.soft, 'Soft');

    const formacoes = curricularDetalhe(cargo.formacoes || [], colab.formacoes || []);
    const certificacoes = curricularDetalhe(cargo.certificacoes || [], colab.certificacoes || []);
    const totalCurr = (cargo.formacoes?.length || 0) + (cargo.certificacoes?.length || 0);
    const possuiCurr = formacoes.itens.filter((i) => i.possui).length + certificacoes.itens.filter((i) => i.possui).length;
    const curricularScore = totalCurr ? Math.round((possuiCurr / totalCurr) * 100) : 100;

    const isc = Math.round(tecnico.score * 0.45 + comportamental.score * 0.35 + curricularScore * 0.2);
    const dimensoes = [...tecnico.itens, ...comportamental.itens];
    const radarData = dimensoes.map((i) => ({ eixo: i.nome, esperado: i.esperado, avaliado: i.avaliado }));

    res.json({
      colaborador: { id: colab.id, nome: colab.nome, area: colab.area, senioridade: colab.senioridade, data_admissao: colab.data_admissao },
      tempo_servico: tempoServico(colab.data_admissao),
      cargo: {
        id: cargo.id, nome: cargo.nome, grupo_hierarquico: cargo.grupo_hierarquico,
        cargo_linha: cargo.cargo_linha, cargo_funcao: cargo.cargo_funcao, senioridade: cargo.senioridade,
      },
      isc,
      classificacao: classificar(isc),
      avaliado_manual: avaliadoManual,
      tecnico: { score: tecnico.score },
      comportamental: { score: comportamental.score },
      curricular: { score: curricularScore, formacoes, certificacoes },
      dimensoes,
      radar: radarData,
    });
  } catch (e) { next(e); }
});

// Edição manual da avaliação (heatmap "Atualizar").
// Body: { hard: { "Skill": nivel }, soft: { ... } }
router.put('/:colaboradorId/avaliacao', can('aderencia', 'editar'), async (req, res, next) => {
  try {
    const exist = await query('SELECT id FROM colaboradores WHERE id = ?', [req.params.colaboradorId]);
    if (!exist.length) return res.status(404).json({ error: 'Colaborador não encontrado.' });
    const clamp = (o) => {
      const out = {};
      for (const [k, v] of Object.entries(o || {})) out[k] = Math.max(0, Math.min(5, Number(v) || 0));
      return out;
    };
    const hard = clamp(req.body?.hard);
    const soft = clamp(req.body?.soft);
    await query(
      'INSERT INTO avaliacoes (colaborador_id, hard, soft) VALUES (?,?,?) ON DUPLICATE KEY UPDATE hard=VALUES(hard), soft=VALUES(soft)',
      [req.params.colaboradorId, JSON.stringify(hard), JSON.stringify(soft)]
    );
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default router;
