import { after } from 'next/server';
import { prisma } from '@/lib/prisma';
import { merchant, denied } from '@/lib/access';
import { allow } from '@/lib/identity';
import { saleDetails, plain, amount } from '@/lib/catalog';
import { STATES, COSTS, phoneSN } from '@/lib/senegalCod';
import { expose, syncOrder, reconcile } from '@/lib/sales';

const fail = (error, status = 400) => Response.json({ error }, { status });
export async function POST(req) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return fail('Format invalide.');
  const b = await req.json().catch(() => null);
  if (
    !b ||
    typeof b.listingId !== 'string' ||
    !b.listingId ||
    b.listingId.length > 100 ||
    typeof b.requestId !== 'string' ||
    !/^[-a-f0-9]{36}$/i.test(b.requestId)
  )
    return fail('Commande invalide.');
  const { listingId, requestId } = b;
  try {
    if (
      !(await allow('checkout:' + listingId, 120, 60)) ||
      !(await allow('phone:' + plain(b.customerPhone).replace(/\D/g, '').slice(-9), 12))
    )
      return fail('Trop de demandes.', 429);
    const receipt = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Listing" WHERE id=${listingId} FOR UPDATE`;
      const listing = await tx.listing.findUnique({ where: { id: listingId } });
      if (!listing?.published) return null;
      const previous = await tx.sale.findUnique({
        where: { listingId_requestId: { listingId, requestId } },
      });
      if (previous) {
        const d = previous.details;
        if (
          d.customerName !== plain(b.customerName) ||
          d.customerPhone !== phoneSN(b.customerPhone) ||
          d.customerAddress !== plain(b.customerAddress, 350) ||
          d.zoneId !== b.zoneId ||
          d.units !== b.units ||
          d.variant !== b.variant ||
          d.paymentMethod !== b.paymentMethod ||
          d.totalPrice !== b.expectedTotal
        )
          return null;
        return previous;
      }
      const c = listing.catalog;
      if (!Number.isInteger(b.units) || b.units < 1 || b.units > c.stock) return null;
      const details = saleDetails(c, b);
      if (!details.shopifyVariant) return null;
      await tx.listing.update({
        where: { id: listingId },
        data: { catalog: { ...c, stock: c.stock - b.units } },
      });
      return tx.sale.create({ data: { listingId, requestId, details } });
    });
    if (!receipt) return fail('Offre indisponible ou stock insuffisant.', 409);
    if (receipt.syncState === 'PENDING') after(() => syncOrder(receipt.id));
    return Response.json(
      { success: true, id: receipt.id, totalPrice: receipt.details.totalPrice },
      { status: 201 },
    );
  } catch (e) {
    if (
      [
        'Coordonnées ou paiement invalides.',
        'Le tarif a changé. Actualise la page.',
        'Offre ou zone invalide',
      ].includes(e.message)
    )
      return fail(e.message);
    return fail('Enregistrement non confirmé. Réessaie sans modifier ta commande.', 503);
  }
}
export async function GET(req) {
  const userId = await merchant();
  if (!userId) return denied();
  const url = new URL(req.url);
  const page = Math.max(1, Math.min(100000, parseInt(url.searchParams.get('page')) || 1));
  const status = url.searchParams.get('status');
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  const where = {
    listing: { userId },
    ...(Object.hasOwn(STATES, status) ? { status } : {}),
    ...(q
      ? {
          OR: ['customerName', 'customerPhone', 'productTitle', 'customerCity', 'driver'].map((k) => ({
            details: { path: [k], string_contains: q, mode: 'insensitive' },
          })),
        }
      : {}),
  };
  const [rows, count] = await Promise.all([
    prisma.sale.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * 50,
      take: 50,
    }),
    prisma.sale.count({ where }),
  ]);
  return Response.json({ orders: rows.map(expose), count, page });
}
export async function PATCH(req) {
  const userId = await merchant();
  if (!userId) return denied();
  const b = await req.json().catch(() => null);
  if (!b || typeof b.orderId !== 'string') return fail('Commande requise');
  const row = await prisma.sale.findFirst({
    where: { id: b.orderId, listing: { userId } },
    include: { listing: true },
  });
  if (!row) return fail('Commande introuvable.', 404);
  if (b.reconcile) {
    try {
      return (await reconcile(row, userId))
        ? Response.json({ success: true })
        : fail('Vérifie la commande dans Shopify avant toute nouvelle tentative.', 409);
    } catch {
      return fail('Shopify indisponible.', 502);
    }
  }
  const status = b.status ?? row.status,
    paid = row.details.shopifyNumber ? row.paid : (b.paid ?? row.paid);
  if (
    !Object.hasOwn(STATES, status) ||
    typeof paid !== 'boolean' ||
    (!row.details.shopifyNumber && paid && status !== 'LIVRE')
  )
    return fail('Seule une commande livrée peut être encaissée.');
  const details = { ...row.details };
  for (const k of Object.keys(COSTS))
    if (k in b) {
      if (!amount(b[k])) return fail('Coût invalide.');
      details[k] = b[k];
    }
  if (typeof b.costsConfirmed === 'boolean') details.costsConfirmed = b.costsConfirmed;
  for (const k of ['driver', 'reason']) if (k in b) details[k] = plain(b[k]);
  details.history = [
    ...(details.history || []),
    {
      time: new Date().toISOString(),
      status,
      paid,
      driver: details.driver || '',
      reason: details.reason || '',
    },
  ];
  const result = await prisma.sale.updateMany({
    where: { id: row.id, updatedAt: row.updatedAt, listing: { userId } },
    data: { status, paid, details },
  });
  return result.count
    ? Response.json({ success: true })
    : fail('Commande modifiée ailleurs. Actualise la page.', 409);
}
