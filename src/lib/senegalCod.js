/**
 * Senegal Cash-On-Delivery (COD) & Financial Management Helper
 * Calculates Revenue, Alibaba/AliExpress Supplier Cost, Delivery Fee by Zone, and Wave Fees.
 */

export const SENEGAL_DELIVERY_ZONES = [
  {
    id: 'dakar_centre',
    label: 'Dakar Centre (Plateau, Médina, Fann, Point E)',
    fee: 1500,
    delay: '24h',
  },
  { id: 'dakar_ouest', label: 'Dakar Ouest (Almadies, Ngor, Ouakam, Mermoz)', fee: 2000, delay: '24h' },
  {
    id: 'dakar_nord',
    label: 'Dakar Nord (Yoff, Ouest-Foire, Nord-Foire, Maristes)',
    fee: 2000,
    delay: '24h',
  },
  {
    id: 'dakar_banlieue',
    label: 'Dakar Banlieue (Pikine, Guédiawaye, Parcelles Assainies)',
    fee: 2500,
    delay: '24h',
  },
  { id: 'rufisque', label: 'Rufisque / Keur Massar / Diamniadio', fee: 3000, delay: '24h-48h' },
  { id: 'thies_mbour', label: 'Thiès / Mbour / Saly', fee: 3500, delay: '24h-48h' },
  { id: 'touba', label: 'Touba / Mbacké / Diourbel', fee: 4000, delay: '48h' },
  { id: 'saint_louis', label: 'Saint-Louis', fee: 4500, delay: '48h' },
  { id: 'kaolack', label: 'Kaolack', fee: 4500, delay: '48h' },
  { id: 'ziguinchor', label: 'Ziguinchor', fee: 5000, delay: '48h-72h' },
  { id: 'autre', label: 'Autre région du Sénégal', fee: 5000, delay: '48h-72h' },
];

export function zoneFor(city) {
  const clean = (s) =>
    String(s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[-_]/g, ' ')
      .trim();
  const value = clean(city);
  return SENEGAL_DELIVERY_ZONES.find((z) =>
    [z.id, z.label, ...z.label.split(/[(),/]/)].some((label) => value && clean(label) === value),
  );
}
export function getDeliveryFeeByZone(city) {
  return zoneFor(city)?.fee ?? null;
}
export function normalizePriceFCFA(value, currency = 'XOF', rate) {
  if (!Number.isFinite(Number(value)) || Number(value) < 0) throw Error('Montant invalide');
  if (currency === 'XOF') return Math.round(Number(value));
  if (!['EUR', 'USD'].includes(currency) || !(rate > 0 && Number.isFinite(rate)))
    throw Error('Taux de conversion requis');
  return Math.round(value * rate);
}
export function formatFCFA(value) {
  return (
    new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(value) || 0) + ' FCFA'
  );
}
export function phoneSN(raw) {
  const n = String(raw || '')
    .replace(/[\s().-]/g, '')
    .replace(/^(?:\+|00)?221/, '');
  return /^[37]\d{8}$/.test(n) ? '+221' + n : '';
}
export function bundles(price, packs = true) {
  return (packs === false ? [1] : [1, 2, 3]).map((units, i) => ({
    units,
    title: ['1 unité', '2 unités (−15 %)', '3 unités (−25 %)'][i],
    price: i ? Math.ceil((price * units * [100, 85, 75][i]) / 10000) * 100 : price,
  }));
}
export function combinations(options = []) {
  if (
    !Array.isArray(options) ||
    options.length > 2 ||
    options.some((o) => !Array.isArray(o?.values) || !o.values.length)
  )
    return [[]];
  return options.reduce(
    (list, opt) =>
      list.flatMap((row) => opt.values.slice(0, 34).map((value) => [...row, value])).slice(0, 34),
    [[]],
  );
}
export const METHODS = ['Espèces', 'Wave', 'Orange Money'];
export const STATES = {
  NOUVEAU: 'À confirmer',
  CONFIRME: 'Confirmée',
  EN_LIVRAISON: 'En livraison',
  LIVRE: 'Livrée',
  REFUSE: 'Refusée',
  RETOUR: 'Retournée',
  ANNULE: 'Annulée',
};
export const COSTS = {
  supplierCost: 'Achat total',
  transit: 'Transit',
  packaging: 'Emballage',
  deliveryFee: 'Livreur',
  adCost: 'Publicité',
  returnFee: 'Retour',
  paymentFee: 'Encaissement',
};
export function calculateOrderFinances(order) {
  const revenue = order.received ?? (order.paid ? order.totalPrice : 0);
  const costs = Object.keys(COSTS).reduce((sum, key) => sum + Number(order[key] ?? 0), 0);
  return {
    revenue,
    costs,
    netProfit: revenue - costs,
    estimated: order.supplierCost == null || !order.costsConfirmed,
  };
}
export function quote(catalog, units, zoneId, variant) {
  const offer = bundles(catalog.price, catalog.packs).find((b) => b.units === units);
  const zone = SENEGAL_DELIVERY_ZONES.find((z) => z.id === zoneId);
  const choice = combinations(catalog.options)[variant];
  if (!offer || !zone || !Number.isInteger(variant) || !choice) throw Error('Offre ou zone invalide');
  const deliveryFee = catalog.rates?.[zone.id] ?? zone.fee;
  const shipping = catalog.freeShipping ? 0 : deliveryFee;
  return { offer, zone, choice, deliveryFee, shipping, totalPrice: offer.price + shipping };
}
export function totals(rows) {
  return rows.reduce(
    (a, r) => {
      const f = calculateOrderFinances(r);
      a.count++;
      if (!['ANNULE', 'RETOUR', 'REFUSE'].includes(r.status)) a.ordered += r.totalPrice;
      if (r.status === 'LIVRE') {
        a.delivered++;
        if (!r.paid) a.pending += Math.max(0, r.totalPrice - f.revenue);
      }
      if (r.status === 'REFUSE' || r.status === 'RETOUR') a.returns++;
      if (r.paid) a.paid++;
      a.revenue += f.revenue;
      a.costs += f.costs;
      a.net += f.netProfit;
      if (f.estimated) a.estimates++;
      return a;
    },
    {
      count: 0,
      ordered: 0,
      delivered: 0,
      pending: 0,
      returns: 0,
      paid: 0,
      revenue: 0,
      costs: 0,
      net: 0,
      estimates: 0,
    },
  );
}
