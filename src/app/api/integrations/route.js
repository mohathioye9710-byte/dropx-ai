import { merchant, denied } from '@/lib/access';
import { connection } from '@/lib/shopify';
import { prisma } from '@/lib/prisma';
export async function GET() {
  const userId = await merchant();
  if (!userId) return denied();
  const shop = await connection(userId);
  return Response.json({ connected: !!shop, domain: shop?.domain || '' });
}
export async function DELETE(req) {
  const userId = await merchant();
  if (!userId) return denied();
  if (req.headers.get('content-type') !== 'application/json') return new Response(null, { status: 400 });
  await prisma.$transaction([
    prisma.listing.updateMany({ where: { userId }, data: { published: false } }),
    prisma.integration.deleteMany({ where: { userId, platform: 'shopify' } }),
  ]);
  return Response.json({ success: true });
}
