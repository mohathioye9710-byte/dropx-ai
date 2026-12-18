import { merchant, denied } from '@/lib/access';
import { prisma } from '@/lib/prisma';
import { origin } from '@/lib/shopify';
import { price, stripe } from '@/lib/billing';
export async function GET() {
  return Response.json({ price: await price().catch(() => null) });
}
export async function POST(req) {
  const id = await merchant();
  if (!id) return denied();
  try {
    const user = await prisma.user.findUnique({ where: { id } });
    const base = origin() + '/settings';
    if (user.subscription && user.stripeCustomer) {
      const portal = await stripe().billingPortal.sessions.create({
        customer: user.stripeCustomer,
        return_url: base,
      });
      return Response.json({ url: portal.url });
    }
    const expected = await price();
    if (!expected || expected !== (await req.json()).price)
      return Response.json({ error: 'Offre indisponible. Actualise les tarifs.' }, { status: 409 });
    const api = stripe();
    let customer = user.stripeCustomer;
    if (!customer) {
      customer = (
        await api.customers.create(
          { email: user.email, metadata: { userId: id } },
          { idempotencyKey: 'customer-' + id },
        )
      ).id;
      await prisma.user.update({ where: { id }, data: { stripeCustomer: customer } });
    }
    const existing = await api.subscriptions.list({ customer, status: 'all' });
    if (existing.data.some((s) => !['canceled', 'incomplete_expired'].includes(s.status)))
      return Response.json(
        { error: 'Abonnement existant. Attends sa synchronisation.' },
        { status: 409 },
      );
    const session = await api.checkout.sessions.create(
      {
        customer,
        mode: 'subscription',
        client_reference_id: id,
        subscription_data: { metadata: { userId: id } },
        line_items: [{ price: process.env.STRIPE_PRICE_ID_SCALE, quantity: 1 }],
        success_url: base + '?payment=return',
        cancel_url: base,
      },
      { idempotencyKey: 'subscribe-' + id + '-' + Math.floor(Date.now() / 1800000) },
    );
    return Response.json({ url: session.url });
  } catch {
    return Response.json({ error: 'Paiement indisponible.' }, { status: 503 });
  }
}
