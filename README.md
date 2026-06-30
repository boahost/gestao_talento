# Gestão de Talentos · log,lab.

Centro geral de **Gestão de Talentos para CMMI 5** — layout profissional, **menu lateral** e identidade da marca (charcoal + dourado).

**Stack:** Vue 3 + Vite (frontend) · Node.js + Express (api) · **MySQL 8** · autenticação **Local/SSO (Keycloak)** · **RBAC** (perfis e permissões por rota).

```
Gestao_Talentos/
├── api/                 → Backend Node + Express (MySQL via mysql2)
│   ├── docker-compose.yml   → MySQL 8 dedicado (porta 3309)
│   └── src/
│       ├── database/    → pool, schema e seed (init.js)
│       ├── permissions.js   → módulos/ações do RBAC
│       ├── middleware/auth.js → JWT + can(modulo, acao)
│       ├── services/intranetAuth.js → SSO Keycloak
│       └── routes/      → auth, perfis, usuarios, colaboradores, ...
├── frontend/            → Vue 3 + Vite + Pinia + Vue Router
└── package.json
```

---

## 🚀 Como rodar

### 1. Pré-requisito: Docker (para o MySQL)
O banco roda em container dedicado (porta **3309**), isolado de outros bancos da máquina.

### 2. Instalar dependências + subir o banco
```bash
npm run setup           # instala api + frontend e sobe o MySQL (docker)
```

### 3. Subir tudo (MySQL + API + Frontend)
```bash
npm run dev
```
- **Frontend:** http://localhost:5173
- **API:** http://localhost:3333 (proxy `/api` já configurado no Vite)
- O **schema é criado automaticamente** na primeira execução, com um **seed mínimo** (dados zerados): perfil **Administrador** + usuário admin.

### 4. Acessar
| Campo | Valor |
|-------|-------|
| **Login** | `luizedu.guitar@gmail.com` |
| **Senha** | `@Luiz123.` |

> ⚠️ O login local acima só funciona com **`LOCAL_AUTH_ENABLED=true`** no `api/.env`. Em modo SSO (`false`), a autenticação é feita pela Intranet/Keycloak.

### Comandos úteis
```bash
npm run db:up      # sobe o MySQL          npm run db:down   # derruba o MySQL
npm run db:reset   # ZERA os dados (mantém perfil admin + usuário admin)
```

---

## 🗄️ Banco de dados (MySQL)

- Container `gestao_talentos_db` (`mysql:8.0`) definido em [api/docker-compose.yml](api/docker-compose.yml), porta host **3309**.
- Conexão via `mysql2` (pool) — variáveis `DB_*` em [api/.env](api/.env.example).
- Schema idempotente (`CREATE TABLE IF NOT EXISTS`) em [api/src/database/init.js](api/src/database/init.js): `perfis`, `usuarios`, `colaboradores`, `gestores`, `cargos`, `catalogos`, `radar`, `avaliacoes`, `disc`.
- **Dados zerados:** o seed cria apenas o perfil **Administrador**, um perfil **Padrão (somente leitura)** e o **usuário admin**. Todo o resto começa vazio — você cadastra pela interface.

---

## 🛡️ Perfis & Permissões (RBAC)

Sistema de **perfil customizado** onde se trava **qualquer rota** por **Visualização**, **Cadastro**, **Edição** e **Exclusão**.

- **Módulos lockáveis:** Dashboard, Colaboradores, Gestores, Matriz, Radar, Aderência, DISC, Configurações, Perfis, Usuários.
- **Ações:** `ver` · `criar` · `editar` · `excluir`.
- **Tela Perfis:** matriz módulo × ação (checkboxes). O perfil **Administrador** tem acesso total e não é editável.
- **Tela Usuários:** cria contas e atribui um perfil; ativa/desativa acesso.
- **Enforcement duplo:**
  - **Backend:** middleware `can(modulo, acao)` em cada rota → **403** sem permissão ([api/src/middleware/auth.js](api/src/middleware/auth.js)).
  - **Frontend:** sidebar filtrada, *guard* de rota (`/sem-acesso`) e botões criar/editar/excluir ocultos conforme a permissão.

> As permissões são recarregadas a cada navegação (`GET /api/auth/me`), então mudanças do admin valem na hora.

---

## 🔐 Autenticação: Local x SSO (Intranet / Keycloak)

Mesma estratégia do **EXPENSE**: `POST /api/auth/login` é um **gateway** que decide o modo via `LOCAL_AUTH_ENABLED` no `.env`.

| `LOCAL_AUTH_ENABLED` | Comportamento |
|----------------------|----------------|
| `true`  | Login **local** (tabela `usuarios` + bcrypt) |
| `false` | Login **SSO** (microsserviço Keycloak da Intranet) |

No modo SSO: valida o **grupo** Keycloak (`INTRANET_REQUIRED_GROUP`), **auto-provisiona** o usuário com o perfil padrão e emite o JWT local. Variáveis e endpoints detalhados em [api/.env.example](api/.env.example).

```
POST /api/auth/login              → gateway (local ou SSO)
POST /api/auth/intranet/login     → login SSO direto
POST /api/auth/intranet/callback  → valida access_token
GET  /api/auth/intranet/config    → modo ativo
GET  /api/auth/me                 → usuário + perfil + permissões
```

---

## 🧩 Módulos

| Menu | Rota | Módulo (RBAC) |
|------|------|---------------|
| Dashboard | `/dashboard` | `dashboard` |
| Colaboradores | `/colaboradores` | `colaboradores` |
| Gestores | `/gestores` | `gestores` |
| Matriz de Competências | `/matriz` | `matriz` |
| Parametrização do Radar | `/radar` | `radar` |
| Aderência por Cargo | `/aderencia` | `aderencia` |
| Relatório DISC | `/disc` | `disc` |
| **Perfis & Permissões** | `/perfis` | `perfis` |
| **Usuários** | `/usuarios` | `usuarios` |
| Configurações | `/config/:tipo` | `configuracoes` |

---

## 🎨 Design

Identidade da tela de login **log,lab.**: sidebar charcoal (`#222327`) com acento **dourado** (`#f5b301`), navegação lateral agrupada, área de conteúdo clara, gráficos em **SVG puro** (radar, donut, barras). Loading no padrão "SARA" no boot e a cada rota.

---

## 📌 Notas

- Dados de domínio começam **zerados** — popule pela interface.
- Para produção: definir `JWT_SECRET`, credenciais `DB_*` de um MySQL gerenciado e `LOCAL_AUTH_ENABLED=false`.
