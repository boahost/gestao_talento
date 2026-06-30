import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import { initDatabase } from './database/init.js';
import { ping } from './database/pool.js';
import { authRequired } from './middleware/auth.js';

import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import colaboradoresRoutes from './routes/colaboradores.js';
import gestoresRoutes from './routes/gestores.js';
import cargosRoutes from './routes/cargos.js';
import catalogosRoutes from './routes/catalogos.js';
import radarRoutes from './routes/radar.js';
import discRoutes from './routes/disc.js';
import aderenciaRoutes from './routes/aderencia.js';
import perfisRoutes from './routes/perfis.js';
import usuariosRoutes from './routes/usuarios.js';

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'gestao-talentos-api', version: '2.0.0', db: 'mysql' }));

// Públicas
app.use('/api/auth', authRoutes);

// Protegidas (autenticação + permissões por rota)
app.use('/api/dashboard', authRequired, dashboardRoutes);
app.use('/api/colaboradores', authRequired, colaboradoresRoutes);
app.use('/api/gestores', authRequired, gestoresRoutes);
app.use('/api/cargos', authRequired, cargosRoutes);
app.use('/api/catalogos', authRequired, catalogosRoutes);
app.use('/api/radar', authRequired, radarRoutes);
app.use('/api/disc', authRequired, discRoutes);
app.use('/api/aderencia', authRequired, aderenciaRoutes);
app.use('/api/perfis', authRequired, perfisRoutes);
app.use('/api/usuarios', authRequired, usuariosRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Erro interno do servidor.' });
});

const PORT = process.env.PORT || 3333;

(async () => {
  try {
    await ping();
    await initDatabase();
  } catch (e) {
    console.error('\n✗ Falha ao conectar/inicializar o MySQL.');
    console.error('  Suba o banco com: npm run db:up (porta 3309) e confira as variáveis DB_* no .env');
    console.error('  Detalhe:', e.message, '\n');
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log(`\n🚀 API Gestão de Talentos (MySQL) em http://localhost:${PORT}`);
    console.log(`   Health: http://localhost:${PORT}/api/health\n`);
  });
})();
