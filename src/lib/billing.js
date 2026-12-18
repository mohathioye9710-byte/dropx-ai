import Stripe from 'stripe';
export const stripe = () => new Stripe(process.env.STRIPE_SECRET_KEY);
export const enabled = () =>
  Boolean(
    process.env.DROPX_BILLING_ENABLED === 'true' &&
    process.env.STRIPE_SECRET_KEY &&
    process.env.STRIPE_PRICE_ID_SCALE &&
    process.env.STRIPE_WEBHOOK_SECRET,
  );
export async function price() {
  if (!enabled()) return null;
  const p = await stripe().prices.retrieve(process.env.STRIPE_PRICE_ID_SCALE);
  if (!p.active || !p.recurring || p.unit_amount == null || p.recurring.usage_type !== 'licensed')
    return null;
  const formatter = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: p.currency });
  return (
    formatter.format(p.unit_amount / 10 ** formatter.resolvedOptions().maximumFractionDigits) +
    ' tous les ' +
    p.recurring.interval_count +
    ' ' +
    { day: 'jour(s)', week: 'semaine(s)', month: 'mois', year: 'an(s)' }[p.recurring.interval]
  );
}
