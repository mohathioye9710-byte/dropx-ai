import { merchant, denied } from '@/lib/access';
import { connection } from '@/lib/shopify';
import { prisma } from '@/lib/prisma';
export async function GET() {
  const userId = await merchant();
  if (!userId) return denied();
  const [shop, drafts, live] = await Promise.all([
    connection(userId),
    prisma.activity.findMany({
      where: { userId, type: { in: ['DRAFT', 'PRODUCT_GENERATE'] } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.listing.findMany({
      where: { userId, published: true },
      select: { id: true, productId: true, domain: true },
    }),
  ]);
  const generatedStores = drafts.map((d) => {
    const l = live.find((x) => x.id === d.id);
    return {
      id: d.id,
      name: d.metadata?.title || d.description,
      status: l ? 'Publié sur Shopify' : 'Brouillon',
      createdAt: d.createdAt,
      metadata: { images: d.metadata?.images || [] },
      domain: l?.domain,
    };
  });
  return Response.json({ domain: shop?.domain, generatedStores });
}

export async function PATCH(req) {
  const userId = await merchant();
  if (!userId) return denied();
  const { id } = (await req.json().catch(() => null)) || {};
  if (!id || typeof id !== 'string') return Response.json({ error: 'Fiche requise.' }, { status: 400 });
  const saved = await prisma.listing.updateMany({
    where: { userId, id, published: true },
    data: { published: false },
  });
  if (!saved.count)
    return Response.json({ error: 'Fiche indisponible. Actualise la liste.' }, { status: 409 });
  return Response.json({ success: true });
}
