import { prisma } from './prisma';
import { connection, graph } from './shopify';
export const expose = (row) => ({
  ...row.details,
  id: row.id,
  status: row.status,
  paid: row.paid,
  createdAt: row.createdAt,
  syncState: row.syncState,
});
const money = (n) => ({ shopMoney: { amount: String(n), currencyCode: 'XOF' } });
export async function syncOrder(id) {
  const taken = await prisma.sale.updateMany({
    where: { id, syncState: 'PENDING' },
    data: { syncState: 'SENDING' },
  });
  if (!taken.count) return;
  try {
    const row = await prisma.sale.findUnique({ where: { id }, include: { listing: true } });
    const d = row.details;
    const shop = await connection(row.listing.userId);
    if (!shop || shop.domain !== row.listing.domain) {
      await prisma.sale.update({ where: { id }, data: { syncState: 'REJECTED' } });
      return;
    }
    const order = {
      currency: 'XOF',
      financialStatus: 'PENDING',
      sourceIdentifier: id,
      tags: ['DropX', 'COD', 'dropx-' + id],
      note: 'DropX ' + id + ' • ' + d.paymentMethod + ' • ' + d.bundleTitle,
      phone: d.customerPhone,
      shippingAddress: {
        lastName: d.customerName,
        address1: d.customerAddress,
        city: d.customerCity,
        countryCode: 'SN',
        phone: d.customerPhone,
      },
      lineItems: [
        { variantId: d.shopifyVariant, quantity: 1, priceSet: money(d.totalPrice - d.shipping) },
      ],
      shippingLines: d.shipping ? [{ title: 'Livraison', priceSet: money(d.shipping) }] : [],
    };
    const { orderCreate } = await graph(
      shop,
      'mutation Send($order:OrderCreateOrderInput!){orderCreate(order:$order){order{id} userErrors{message}}}',
      { order },
    );
    if (!orderCreate.order?.id) {
      await prisma.sale.update({ where: { id }, data: { syncState: 'REJECTED' } });
      return;
    }
    await prisma.sale.update({
      where: { id },
      data: { syncedId: orderCreate.order.id, syncState: 'SYNCED' },
    });
  } catch {
    await prisma.sale.update({ where: { id }, data: { syncState: 'CHECK' } });
  }
}
export async function reconcile(row, userId) {
  const shop = await connection(userId);
  if (!shop || shop.domain !== row.listing.domain) return false;
  const { orders } = await graph(
    shop,
    'query Check($query:String!){orders(first:2,query:$query){nodes{id tags}}}',
    { query: 'tag:dropx-' + row.id },
  );
  const found = orders.nodes.find((o) => o.tags.includes('dropx-' + row.id));
  if (found) {
    await prisma.sale.update({
      where: { id: row.id },
      data: { syncedId: found.id, syncState: 'SYNCED' },
    });
    return true;
  }
  if (row.syncState === 'REJECTED' || row.syncState === 'PENDING') {
    await prisma.sale.updateMany({
      where: { id: row.id, syncState: 'REJECTED' },
      data: { syncState: 'PENDING' },
    });
    await syncOrder(row.id);
    return true;
  }
  return false;
}
