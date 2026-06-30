// Cria o schema (idempotente) e faz o seed mínimo (dados zerados):
// apenas perfis padrão + usuário administrador.
import bcrypt from 'bcryptjs';
import { pool, raw, query } from './pool.js';
import { fullPermissions, readOnlyPermissions } from '../permissions.js';
import { superAdminEmails } from '../config/superadmins.js';

const DDL = [
  `CREATE TABLE IF NOT EXISTS perfis (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    descricao VARCHAR(255) NULL,
    is_admin TINYINT(1) NOT NULL DEFAULT 0,
    permissoes JSON NOT NULL,
    ativo TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(160) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    senha VARCHAR(255) NULL,
    perfil_id INT NULL,
    ativo TINYINT(1) NOT NULL DEFAULT 1,
    intranet TINYINT(1) NOT NULL DEFAULT 0,
    telefone VARCHAR(40) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_usuarios_perfil FOREIGN KEY (perfil_id) REFERENCES perfis(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS colaboradores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(160) NOT NULL,
    email VARCHAR(190) NULL,
    celular VARCHAR(40) NULL,
    cargo_id INT NULL,
    senioridade VARCHAR(60) NULL,
    area VARCHAR(160) NULL,
    data_admissao DATE NULL,
    certificacoes JSON NULL,
    formacoes JSON NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'inativo',
    intranet TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS gestores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(160) NOT NULL,
    email VARCHAR(190) NULL,
    area VARCHAR(160) NULL,
    equipe JSON NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ativo',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS cargos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(200) NOT NULL,
    grupo_hierarquico VARCHAR(160) NULL,
    cargo_linha VARCHAR(160) NULL,
    cargo_funcao VARCHAR(160) NULL,
    senioridade VARCHAR(60) NULL,
    objetivo TEXT NULL,
    responsabilidades JSON NULL,
    hard_skills JSON NULL,
    soft_skills JSON NULL,
    certificacoes JSON NULL,
    formacoes JSON NULL,
    ativo TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS catalogos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tipo VARCHAR(40) NOT NULL,
    nome VARCHAR(255) NOT NULL,
    ativo TINYINT(1) NOT NULL DEFAULT 1,
    ordem INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_catalogos_tipo (tipo)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS radar (
    cargo_id INT PRIMARY KEY,
    hard JSON NULL,
    soft JSON NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS avaliacoes (
    colaborador_id INT PRIMARY KEY,
    hard JSON NULL,
    soft JSON NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS disc (
    id INT AUTO_INCREMENT PRIMARY KEY,
    colaborador_id INT NOT NULL,
    data DATE NOT NULL,
    D INT NOT NULL DEFAULT 0,
    I INT NOT NULL DEFAULT 0,
    S INT NOT NULL DEFAULT 0,
    C INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
];

export async function migrate() {
  for (const stmt of DDL) await raw(stmt);
}

export async function seedIfEmpty() {
  const [{ total }] = await query('SELECT COUNT(*) AS total FROM perfis');
  if (Number(total) > 0) return;

  const adminRes = await query(
    'INSERT INTO perfis (nome, descricao, is_admin, permissoes, ativo) VALUES (?,?,?,?,1)',
    ['Administrador', 'Acesso total ao sistema', 1, JSON.stringify(fullPermissions())]
  );
  const adminPerfilId = adminRes.insertId;

  await query(
    'INSERT INTO perfis (nome, descricao, is_admin, permissoes, ativo) VALUES (?,?,?,?,1)',
    ['Padrão (somente leitura)', 'Apenas visualização', 0, JSON.stringify(readOnlyPermissions())]
  );

  const senha = bcrypt.hashSync('@Luiz123.', 8);
  await query(
    'INSERT INTO usuarios (nome, email, senha, perfil_id, ativo, intranet) VALUES (?,?,?,?,1,0)',
    ['Luiz Eduardo', 'luizedu.guitar@gmail.com', senha, adminPerfilId]
  );

  console.log('✓ Seed mínimo aplicado (dados zerados): perfil Administrador + usuário admin.');
  console.log('  Login: luizedu.guitar@gmail.com / @Luiz123.');
}

// Garante que os e-mails super admin existam com o perfil Administrador.
export async function ensureSuperAdmins() {
  const adminRows = await query('SELECT id FROM perfis WHERE is_admin = 1 ORDER BY id ASC LIMIT 1');
  if (!adminRows.length) return;
  const adminId = adminRows[0].id;
  for (const email of superAdminEmails) {
    const ex = await query('SELECT id, perfil_id, ativo FROM usuarios WHERE LOWER(email) = ?', [email]);
    if (ex.length) {
      if (ex[0].perfil_id !== adminId || !ex[0].ativo) {
        await query('UPDATE usuarios SET perfil_id = ?, ativo = 1 WHERE id = ?', [adminId, ex[0].id]);
        console.log(`✓ Super admin reforçado: ${email} → Administrador`);
      }
    } else {
      const nome = email.split('@')[0].replace(/[._]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      await query('INSERT INTO usuarios (nome, email, senha, perfil_id, ativo, intranet) VALUES (?,?,?,?,1,1)', [nome, email, null, adminId]);
      console.log(`✓ Super admin criado: ${email} (perfil Administrador)`);
    }
  }
}

// Apaga TODOS os dados de domínio e recria o seed mínimo (mantém schema).
export async function resetDatabase() {
  const tables = ['disc', 'avaliacoes', 'radar', 'cargos', 'gestores', 'colaboradores', 'catalogos', 'usuarios', 'perfis'];
  await raw('SET FOREIGN_KEY_CHECKS=0');
  for (const t of tables) await raw(`TRUNCATE TABLE ${t}`);
  await raw('SET FOREIGN_KEY_CHECKS=1');
  await seedIfEmpty();
  await ensureSuperAdmins();
}

export async function initDatabase() {
  await migrate();
  await seedIfEmpty();
  await ensureSuperAdmins();
}

// Execução direta: node src/database/init.js [--reset]
if (import.meta.url === `file://${process.argv[1]}`) {
  const run = process.argv.includes('--reset') ? resetDatabase : initDatabase;
  run()
    .then(() => { console.log('OK'); return pool.end(); })
    .then(() => process.exit(0))
    .catch((e) => { console.error(e); process.exit(1); });
}
