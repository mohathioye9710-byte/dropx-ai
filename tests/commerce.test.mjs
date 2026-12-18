import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePriceFCFA,
  phoneSN,
  totals,
  SENEGAL_DELIVERY_ZONES as zones,
  quote,
  bundles,
  getDeliveryFeeByZone,
} from '../src/lib/senegalCod.js';
import { catalogOf, publicCatalog, saleDetails } from '../src/lib/catalog.js';
import { allowed } from '../src/lib/imports.js';
const c = catalogOf({
  title: 'Fiche',
  merchantPhone: '77 111 22 33',
  stock: 10,
  price: 10900,
  supplierCost: 4000,
  transit: 1000,
  packaging: 0,
  adCost: 1500,
  waveFee: 150,
  orangeFee: 100,
  images: ['https://example.org/img'],
  options: [
    { name: 'Taille', values: ['S', 'M'] },
    { name: 'Coloris', values: ['Bleu', 'Vert'] },
  ],
});
const b = {
  customerName: 'Test',
  customerPhone: '+221 77 111 22 33',
  customerAddress: 'Test',
  zoneId: 'autre',
  units: 3,
  variant: 2,
  expectedTotal: 29600,
  paymentMethod: 'Espèces',
};
test('XOF et taux explicites', () => {
  for (const n of [0, 1, 100, 499, 500, 501, 15000]) assert.equal(normalizePriceFCFA(n), n);
  assert.throws(() => normalizePriceFCFA(-1));
  assert.throws(() => normalizePriceFCFA(20, 'USD'));
  assert.equal(normalizePriceFCFA(2, 'EUR', 660), 1320);
});
test('11 zones et livraison offerte', () => {
  for (const z of zones) assert.equal(getDeliveryFeeByZone(z.label), z.fee);
  const q = quote({ ...c, freeShipping: true }, 1, 'touba', 0);
  assert.equal(q.deliveryFee, 4000);
  assert.equal(q.shipping, 0);
  assert.equal(quote({ ...c, rates: { touba: 0 } }, 1, 'touba', 0).deliveryFee, 0);
});
test('Numéro local ou international', () => {
  for (const n of ['77 111 22 33', '+221771112233', '00221771112233', '221771112233'])
    assert.equal(phoneSN(n), '+221771112233');
  assert.equal(phoneSN('123'), '');
});
test('Packs et variantes', () => {
  assert.equal(bundles(10900)[2].price, 24600);
  const r = saleDetails(c, b);
  assert.equal(r.choice, 'M / Bleu');
  assert.equal(r.totalPrice, 29600);
  assert.equal(r.supplierCost, 12000);
  assert.equal(r.paymentFee, 0);
  assert.equal(saleDetails(c, { ...b, paymentMethod: 'Wave' }).paymentFee, 150);
});
test('Validation de la commande', () => {
  for (const patch of [
    { units: 0 },
    { units: 4 },
    { variant: -1 },
    { expectedTotal: 9 },
    { zoneId: 'inconnue' },
    { customerPhone: '' },
    { customerName: '' },
  ])
    assert.throws(() => saleDetails(c, { ...b, ...patch }));
  assert.ok(!('supplierCost' in publicCatalog(c)));
});
test('Bénéfice encaissé et coûts de refus', () => {
  let r = {
    status: 'LIVRE',
    paid: true,
    totalPrice: 15000,
    supplierCost: 4000,
    deliveryFee: 2000,
    transit: 1000,
    adCost: 1500,
  };
  assert.equal(totals([r]).net, 6500);
  assert.equal(
    totals([r, { status: 'REFUSE', paid: false, totalPrice: 8000, returnFee: 500 }]).net,
    6000,
  );
  assert.equal(totals([{ ...r, paid: false }]).pending, 15000);
});
test('Destinations autorisées', () => {
  assert.ok(allowed('https://fr.aliexpress.com/item/123'));
  for (const s of ['http://amazon.com', 'https://notamazon.com', 'https://example.org', 'abc'])
    assert.equal(allowed(s), false);
});
import { importedOrder } from '../src/lib/shopifyOrders.js';
test('Import Shopify, paiements partiels et exclusion des ventes DropX', () => {
  const money = (amount) => ({ shopMoney: { amount, currencyCode: 'XOF' } });
  const row = {
    tags: [],
    name: '#101',
    currentTotalPriceSet: money(10000),
    netPaymentSet: money(4500),
    paymentGatewayNames: [],
    lineItems: { nodes: [{ title: 'Lampe', currentQuantity: 2 }] },
  };
  const sale = importedOrder(row);
  assert.equal(sale.units, 2);
  const summary = totals([{ ...sale, status: 'LIVRE', paid: false }]);
  assert.equal(summary.revenue, 4500);
  assert.equal(summary.pending, 5500);
  for (const patch of [
    { tags: ['dropx-xyz'] },
    { test: true },
    { shippingAddress: { name: 'Prospect WhatsApp' } },
  ])
    assert.equal(importedOrder({ ...row, ...patch }), null);
});
test('Options réservées ou trop nombreuses', () => {
  for (const options of [
    [{ name: 'Offre', values: ['X'] }],
    Array(2).fill({ name: 'Couleur', values: ['Bleu'] }),
    [{ name: 'Taille', values: Array.from({ length: 34 }, (_, i) => String(i)) }],
  ])
    assert.throws(() => catalogOf({ ...c, options }));
});
