// E-mails que são SEMPRE administradores, independente do perfil no banco
// e do modo de login (local ou SSO). Pode ser estendido via env SUPERADMIN_EMAILS.
const DEFAULT = ['jose.junior@loglabdigital.com.br'];

const fromEnv = (process.env.SUPERADMIN_EMAILS || '')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const superAdminEmails = [...new Set([...DEFAULT.map((e) => e.toLowerCase()), ...fromEnv])];

export function isSuperAdmin(email) {
  return !!email && superAdminEmails.includes(String(email).toLowerCase());
}
