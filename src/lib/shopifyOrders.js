import { phoneSN } from './senegalCod.js';
export function importedOrder(order) {
  const address = order.shippingAddress || {};
  const total = order.currentTotalPriceSet.shopMoney;
  const collected = order.netPaymentSet.shopMoney;
  const totalPrice = Number(total.amount),
    received = Number(collected.amount);
  if (
    order.test ||
    order.tags.some((t) => /^dropx(?:-|$)/i.test(t)) ||
    /prospect whatsapp/i.test(address.name || '') ||
    [total, collected].some((m) => m.currencyCode !== 'XOF') ||
    ![totalPrice, received].every(Number.isSafeInteger)
  )
    return null;
  const lines = order.lineItems.nodes;
  return {
    shopifyNumber: order.name,
    customerName: address.name || order.name,
    customerPhone: phoneSN(address.phone || order.phone),
    customerAddress: address.address1 || '',
    customerCity: address.city || '',
    totalPrice,
    received,
    paymentMethod: 'Shopify · ' + (order.paymentGatewayNames.join(', ') || 'à vérifier'),
    units: lines.reduce((a, l) => a + l.currentQuantity, 0),
    bundleTitle: order.name,
    productTitle: lines.map((l) => l.currentQuantity + ' × ' + l.title).join(', '),
  };
}
