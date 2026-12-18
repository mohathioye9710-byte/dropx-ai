import { phoneSN, SENEGAL_DELIVERY_ZONES, combinations, quote, METHODS } from './senegalCod.js';
export const plain = (v, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
export const amount = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 100000000;
export function https(value) {
  try {
    const u = new URL(value);
    if (u.protocol === 'https:' && !u.username && !u.password) return u.href;
  } catch {}
  return '';
}
export function catalogOf(p) {
  const title = plain(p.title, 160),
    phone = phoneSN(p.merchantPhone);
  if (!title || !phone || !amount(p.price) || !p.price || !amount(p.stock) || !p.stock)
    throw Error('Vérifie le titre, le téléphone, le stock et le prix.');
  const options = (p.options || []).map((o) => ({
    name: plain(o.name),
    values: [...new Set(o.values.map((v) => plain(v)).filter(Boolean))],
  }));
  if (new Set(['offre', ...options.map((o) => o.name.toLowerCase())]).size !== options.length + 1)
    throw Error('Choisis des noms différents pour les options. Le nom Offre est réservé.');
  if (
    options.length > 2 ||
    options.some((o) => !o.name || !o.values.length || o.values.length > 33) ||
    combinations(options).length > 33
  )
    throw Error('Maximum 2 options et 33 combinaisons.');
  const rates = Object.fromEntries(SENEGAL_DELIVERY_ZONES.map((z) => [z.id, p.rates?.[z.id] ?? z.fee]));
  if (
    !Object.values(rates).every(amount) ||
    ![p.supplierCost, p.transit, p.packaging, p.adCost, p.waveFee, p.orangeFee].every(amount)
  )
    throw Error('Vérifie les coûts en FCFA.');
  const images = (p.images || []).map(https).filter(Boolean).slice(0, 10);
  if (!images.length) throw Error('Ajoute une photo avec une adresse HTTPS.');
  return {
    title,
    merchantPhone: phone,
    storeName: plain(p.storeName) || 'Boutique',
    logo: https(p.logo),
    price: p.price,
    stock: p.stock,
    color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#16634c',
    hook: plain(p.hook, 150),
    benefits: (p.benefits || [])
      .map((x) => plain(x, 180))
      .filter(Boolean)
      .slice(0, 4),
    packs: p.packs !== false,
    description: plain(p.description, 4000),
    images,
    options,
    rates,
    freeShipping: p.freeShipping === true,
    supplierCost: p.supplierCost,
    transit: p.transit,
    packaging: p.packaging,
    adCost: p.adCost,
    waveFee: p.waveFee,
    orangeFee: p.orangeFee,
    faq: (p.faq || [])
      .slice(0, 8)
      .map((q) => ({ question: plain(q.question, 200), answer: plain(q.answer, 500) })),
  };
}
export function saleDetails(c, b) {
  const { units, variant, zoneId, paymentMethod } = b;
  const q = quote(c, units, zoneId, variant);
  const customerName = plain(b.customerName),
    customerPhone = phoneSN(b.customerPhone),
    customerAddress = plain(b.customerAddress, 350);
  if (!customerName || !customerPhone || !customerAddress || !METHODS.includes(paymentMethod))
    throw Error('Coordonnées ou paiement invalides.');
  if (q.totalPrice !== b.expectedTotal) throw Error('Le tarif a changé. Actualise la page.');
  return {
    customerName,
    customerPhone,
    customerAddress,
    paymentMethod,
    customerCity: q.zone.label,
    productTitle: c.title,
    units,
    variant,
    zoneId,
    choice: q.choice.join(' / '),
    bundleTitle: q.offer.title,
    totalPrice: q.totalPrice,
    shipping: q.shipping,
    deliveryFee: q.deliveryFee,
    supplierCost: c.supplierCost * units,
    transit: c.transit * units,
    packaging: c.packaging,
    adCost: c.adCost,
    paymentFee:
      paymentMethod === 'Wave' ? c.waveFee : paymentMethod === 'Orange Money' ? c.orangeFee : 0,
    returnFee: 0,
    history: [],
    shopifyVariant: c.variants?.[variant * (c.packs === false ? 1 : 3) + units - 1] || null,
  };
}
export function publicCatalog(c) {
  const {
    title,
    merchantPhone,
    storeName,
    logo,
    price,
    stock,
    color,
    description,
    hook,
    benefits,
    packs,
    images,
    options,
    rates,
    freeShipping,
    faq,
  } = c;
  return {
    title,
    merchantPhone,
    storeName,
    logo,
    price,
    stock,
    color,
    description,
    hook,
    benefits,
    packs,
    images,
    options,
    rates,
    freeShipping,
    faq,
  };
}
