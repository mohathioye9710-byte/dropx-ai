import { prisma } from '@/lib/prisma';
import { allow } from '@/lib/identity';
export async function POST(req) {
  const { id, visitor } = await req.json();
  if (
    typeof id !== 'string' ||
    !/^[-a-f0-9]{36}$/i.test(visitor) ||
    !(await prisma.listing.findFirst({ where: { id, published: true } }))
  )
    return new Response(null, { status: 400 });
  if ((await allow('visit:' + visitor + ':' + id, 1, 86400)) && (await allow('views:' + id, 600, 60)))
    await prisma.trafficEvent.create({
      data: { shopDomain: id, eventType: 'page_view', visitorId: visitor },
    });
  return new Response(null, { status: 204 });
}
