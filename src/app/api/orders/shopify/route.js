import { createHash } from 'node:crypto';
import { merchant, denied } from '@/lib/access';
import { connection, graph } from '@/lib/shopify';
import { prisma } from '@/lib/prisma';
import { importedOrder } from '@/lib/shopifyOrders';
import { allow } from '@/lib/identity';
const query = `query Orders($after:String){
 orders(first:20,after:$after,sortKey:CREATED_AT,reverse:true){
 pageInfo{hasNextPage endCursor}
 nodes{id name test tags createdAt cancelledAt phone paymentGatewayNames
 shippingAddress{name phone address1 city}
 currentTotalPriceSet{shopMoney{amount currencyCode}}
 netPaymentSet{shopMoney{amount currencyCode}}
 lineItems(first:50){pageInfo{hasNextPage} nodes{title currentQuantity}}}
 }}`;
export async function POST(req) {
  const userId = await merchant();
  if (!userId) return denied();
  const body = await req.json().catch(() => null);
  if (!body || (body.after != null && (typeof body.after !== 'string' || body.after.length > 2048)))
    return new Response(null, { status: 400 });
  if (!(await allow('shop-orders:' + userId, 30, 60)))
    return Response.json({ error: 'Réessaie dans une minute.' }, { status: 429 });
  try {
    const shop = await connection(userId);
    if (!shop)
      return Response.json({ error: 'Connecte ta boutique dans les paramètres.' }, { status: 409 });
    const { orders } = await graph(shop, query, { after: body.after || null });
    const listingId =
      'shopify-' +
      createHash('sha256')
        .update(userId + '|' + shop.domain)
        .digest('hex');
    await prisma.listing.upsert({
      where: { id: listingId },
      create: { id: listingId, userId, domain: shop.domain, catalog: {} },
      update: {},
    });
    let count = 0;
    for (const order of orders.nodes) {
      const incoming = importedOrder(order);
      if (!incoming || order.lineItems.pageInfo.hasNextPage) continue;
      const requestId = order.id;
      const previous = await prisma.sale.findFirst({
        where: { listing: { userId, domain: shop.domain }, syncedId: requestId },
      });
      if (previous && previous.listingId !== listingId) continue;
      const details = { history: [], ...previous?.details, ...incoming };
      const data = {
        details,
        paid: incoming.received > 0 && incoming.received >= incoming.totalPrice,
        ...(order.cancelledAt ? { status: 'ANNULE' } : {}),
      };
      if (previous) {
        const saved = await prisma.sale.updateMany({
          where: { id: previous.id, updatedAt: previous.updatedAt },
          data,
        });
        if (!saved.count) continue;
      } else
        await prisma.sale.upsert({
          where: { listingId_requestId: { listingId, requestId } },
          create: {
            listingId,
            requestId,
            syncedId: requestId,
            syncState: 'SYNCED',
            createdAt: new Date(order.createdAt),
            ...data,
          },
          update: {},
        });
      count++;
    }
    return Response.json({
      count,
      ignored: orders.nodes.length - count,
      after: orders.pageInfo.hasNextPage ? orders.pageInfo.endCursor : null,
    });
  } catch {
    return Response.json(
      {
        error:
          'Import incomplet. Vérifie les accès aux commandes et aux coordonnées Shopify, puis relance la page.',
      },
      { status: 502 },
    );
  }
}
