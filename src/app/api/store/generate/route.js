import { merchant, denied } from '@/lib/access';
import { prisma } from '@/lib/prisma';
export async function POST(req) {
  const userId = await merchant();
  if (!userId) return denied();
  const { id, storeData } = (await req.json().catch(() => null)) || {};
  if (typeof storeData?.title !== 'string' || (id && typeof id !== 'string'))
    return Response.json({ error: 'Fiche invalide.' }, { status: 400 });
  if (!storeData?.title?.trim() || JSON.stringify(storeData).length > 300000)
    return Response.json({ error: 'Titre requis ou fiche trop volumineuse.' }, { status: 400 });
  const data = { description: storeData.title.trim().slice(0, 160), metadata: storeData };
  const type = 'DRAFT';
  if (id) {
    const result = await prisma.activity.updateMany({ where: { userId, type, id }, data });
    if (!result.count) return new Response(null, { status: 404 });
    return Response.json({ id });
  }
  const created = await prisma.activity.create({ data: { ...data, userId, type } });
  return Response.json({ id: created.id });
}
export async function GET(req) {
  const userId = await merchant();
  if (!userId) return denied();
  const id = new URL(req.url).searchParams.get('id');
  const activity = await prisma.activity.findFirst({
    where: { userId, type: { in: ['DRAFT', 'PRODUCT_GENERATE'] }, ...(id ? { id } : {}) },
    orderBy: { createdAt: 'desc' },
  });
  const listing =
    activity &&
    (await prisma.listing.findFirst({
      where: { id: activity.id, userId },
      select: { catalog: true, updatedAt: true },
    }));
  return Response.json({
    activity,
    stock: listing?.catalog.stock,
    revision: listing?.updatedAt ?? null,
  });
}
