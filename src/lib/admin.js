// Comptes administrateurs : adresses listées dans ADMIN_EMAILS (ou ADMIN_EMAIL), séparées par des virgules.
const norm = (v) => String(v || '').trim().toLowerCase();
export function isAdmin(email, env = process.env) {
  const mail = norm(email);
  if (!mail.includes('@')) return false;
  return String(env.ADMIN_EMAILS || env.ADMIN_EMAIL || '')
    .split(/[\s,;]+/)
    .map(norm)
    .includes(mail);
}
