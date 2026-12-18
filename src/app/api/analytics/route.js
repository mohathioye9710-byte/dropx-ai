import { merchant, denied } from '@/lib/access';
import { prisma } from '@/lib/prisma';
import { expose } from '@/lib/sales';
import { totals } from '@/lib/senegalCod';
export async function GET(req) {
  const userId = await merchant();
  if (!userId) return denied();
  const days = Number(new URL(req.url).searchParams.get('days')) || 30;
  if (![7, 30, 90, 365].includes(days)) return new Response(null, { status: 400 });
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - days + 1);
  const prior = new Date(start.getTime() - days * 86400000);
  const rows = await prisma.sale.findMany({
    where: { listing: { userId }, createdAt: { gte: prior } },
    orderBy: { createdAt: 'desc' },
  });
  const current = rows.filter((r) => r.createdAt >= start).map(expose);
  const previous = rows.filter((r) => r.createdAt < start).map(expose);
  const ids = await prisma.listing.findMany({ where: { userId }, select: { id: true } });
  const visits = await prisma.trafficEvent.groupBy({
    by: ['visitorId'],
    where: {
      shopDomain: { in: ids.map((i) => i.id) },
      eventType: 'page_view',
      createdAt: { gte: start },
    },
  });
  const series = Object.entries(
    Object.groupBy(current, (r) => r.createdAt.toISOString().slice(0, 10)),
  ).map(([day, list]) => ({ day, ...totals(list) }));
  return Response.json({
    now: totals(current),
    previous: totals(previous),
    series,
    visitors: visits.length || null,
  });
}
