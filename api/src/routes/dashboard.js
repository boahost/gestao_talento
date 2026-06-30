import { Router } from 'express';
import { query } from '../database/pool.js';
import { can } from '../middleware/auth.js';

const router = Router();

router.get('/', can('dashboard', 'ver'), async (req, res, next) => {
  try {
    const [{ colaboradores }] = await query('SELECT COUNT(*) AS colaboradores FROM colaboradores');
    const [{ ativos }] = await query('SELECT COUNT(*) AS ativos FROM colaboradores WHERE status = "ativo"');
    const [{ gestores }] = await query('SELECT COUNT(*) AS gestores FROM gestores');
    const [{ cargos }] = await query('SELECT COUNT(*) AS cargos FROM cargos');
    const [{ disc }] = await query('SELECT COUNT(DISTINCT colaborador_id) AS disc FROM disc');
    const cat = async (tipo) => Number((await query('SELECT COUNT(*) AS t FROM catalogos WHERE tipo = ?', [tipo]))[0].t);
    const [hard_skills, soft_skills, certificacoes, formacoes] = await Promise.all([
      cat('hard_skills'), cat('soft_skills'), cat('certificacoes'), cat('formacoes'),
    ]);

    const grupoRows = await query(
      `SELECT COALESCE(cg.grupo_hierarquico, 'Sem cargo') AS nome, COUNT(*) AS total
         FROM colaboradores c LEFT JOIN cargos cg ON cg.id = c.cargo_id
        WHERE c.status = 'ativo'
        GROUP BY COALESCE(cg.grupo_hierarquico, 'Sem cargo') ORDER BY total DESC`
    );
    const senRows = await query(
      `SELECT CASE WHEN senioridade IS NULL OR senioridade IN ('', '—') THEN 'Não informado' ELSE senioridade END AS nome, COUNT(*) AS total
         FROM colaboradores WHERE status = 'ativo'
        GROUP BY CASE WHEN senioridade IS NULL OR senioridade IN ('', '—') THEN 'Não informado' ELSE senioridade END
        ORDER BY total DESC`
    );

    res.json({
      kpis: {
        colaboradores: Number(colaboradores),
        colaboradores_ativos: Number(ativos),
        gestores: Number(gestores),
        cargos: Number(cargos),
        hard_skills, soft_skills, certificacoes, formacoes,
        disc_aplicados: Number(disc),
      },
      distribuicao_grupo: grupoRows.map((r) => ({ nome: r.nome, total: Number(r.total) })),
      distribuicao_senioridade: senRows.map((r) => ({ nome: r.nome, total: Number(r.total) })),
      cobertura_acesso: { ativos: Number(ativos), inativos: Number(colaboradores) - Number(ativos) },
    });
  } catch (e) { next(e); }
});

export default router;
