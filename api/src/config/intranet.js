// Configuração de autenticação Intranet/SSO (Keycloak), espelhando o EXPENSE.
// O toggle local x SSO é definido por LOCAL_AUTH_ENABLED no .env.

function toBool(value, def = false) {
  if (value === undefined || value === null || value === '') return def;
  return ['1', 'true', 'on', 'yes'].includes(String(value).trim().toLowerCase());
}

const requiredGroup = (process.env.INTRANET_REQUIRED_GROUP || '').trim();
const allowedRaw = process.env.INTRANET_ALLOWED_GROUPS || process.env.INTRANET_REQUIRED_GROUP || '';

export const intranet = {
  // Endpoint de login do microsserviço (Keycloak via Intranet).
  loginUrl:
    process.env.INTRANET_LOGIN_URL ||
    'https://infra.loglabprojetos.com.br/microsservices/auth/login',

  // Endpoint de userinfo (validação de access_token).
  userinfoUrl:
    process.env.INTRANET_USERINFO_URL ||
    'https://ssso.loglabprojetos.com.br/realms/keycloak_intranet/protocol/openid-connect/userinfo',

  // Grupo exigido para acesso à aplicação (vazio = sem restrição de grupo).
  requiredGroup,
  allowedGroups: allowedRaw.split(',').map((s) => s.trim()).filter(Boolean),

  // true  → autenticação local (banco próprio, bcrypt)
  // false → autenticação via SSO/Intranet (Keycloak)
  // Default true para funcionar localmente; em produção defina false.
  localAuthEnabled: toBool(process.env.LOCAL_AUTH_ENABLED, true),

  // Emissor esperado em tokens JWT da Intranet.
  jwtIssuer:
    process.env.INTRANET_JWT_ISSUER ||
    'https://ssso.loglabprojetos.com.br/realms/keycloak_intranet',
};
