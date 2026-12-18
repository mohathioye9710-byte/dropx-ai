import { getServerSession } from 'next-auth/next';
import { authOptions } from './auth';
import { prisma } from './prisma';
import { allow } from './identity';
import { isAdmin } from './admin';
export async function merchant() {
  return (await getServerSession(authOptions))?.user?.id || null;
}
export const denied = () => Response.json({ error: 'Connecte-toi pour continuer.' }, { status: 401 });
export async function guard(request, action = 'read') {
  const id = await merchant();
  if (!id) return { error: denied() };
  if (action === 'read') return { id };
  if (
    Number(request.headers.get('content-length')) > (action === 'music' ? 16 * 1024 * 1024 : 256 * 1024)
  )
    return { error: Response.json({ error: 'Envoi trop volumineux.' }, { status: 413 }) };
  const user = await prisma.user.findUnique({ where: { id }, select: { planUntil: true, email: true } });
  const admin = isAdmin(user?.email);
  const pro = admin || user?.planUntil > new Date();
  const limit = admin ? (action === 'video' ? 25 : 1000) : action === 'video' ? (pro ? 5 : 1) : pro ? 100 : 10;
  const category = action === 'video' ? 'video' : 'ia';
  if (
    !(await allow(category + ':' + id, limit, 86400)) ||
    !(await allow('global:' + category, category === 'video' ? 25 : 1000, 86400))
  )
    return { error: Response.json({ error: 'Quota quotidien atteint.' }, { status: 429 }) };
  return { id };
}
