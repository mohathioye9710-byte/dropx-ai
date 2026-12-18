import { prisma } from '@/lib/prisma';
import { merchant, denied } from '@/lib/access';
import { plain } from '@/lib/catalog';
import { redeem } from '@/lib/identity';
import { isAdmin } from '@/lib/admin';
const select = { name: true, email: true, preferences: true, planUntil: true, subscription: true };
export async function GET() {
  const id = await merchant();
  if (!id) return denied();
  const user = await prisma.user.findUnique({ where: { id }, select });
  const admin = isAdmin(user.email);
  return Response.json({
    ...user,
    subscription: !!user.subscription,
    admin,
    pro: admin || user.planUntil > new Date(),
  });
}
export async function PATCH(req) {
  const id = await merchant();
  if (!id) return denied();
  const b = await req.json();
  const name = plain(b.name, 80);
  if (!name) return Response.json({ error: 'Indique ton nom.' }, { status: 400 });
  await prisma.user.update({
    where: { id },
    data: {
      name,
      preferences: {
        orders: b.orders === true,
        avatar: ['vert', 'bleu', 'rose'].includes(b.avatar) ? b.avatar : 'vert',
      },
    },
  });
  return Response.json({ success: true });
}
export async function DELETE(req) {
  const id = await merchant();
  if (!id) return denied();
  const user = await prisma.user.findUnique({ where: { id } });
  if (user.subscription)
    return Response.json(
      { error: 'Résilie ton abonnement avant de fermer le compte.' },
      { status: 409 },
    );
  const b = await req.json();
  if (b.confirm !== 'SUPPRIMER' || !(await redeem(user.email, b.code)))
    return Response.json({ error: 'Confirmation ou code incorrect.' }, { status: 400 });
  await prisma.$transaction(async (tx) => {
    const listings = await tx.listing.findMany({ where: { userId: id }, select: { id: true } });
    await tx.trafficEvent.deleteMany({ where: { shopDomain: { in: listings.map((l) => l.id) } } });
    await tx.sale.deleteMany({ where: { listing: { userId: id } } });
    await tx.user.delete({ where: { id } });
  });
  return Response.json({ success: true });
}
