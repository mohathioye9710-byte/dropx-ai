import { stripe } from '@/lib/billing';
import { prisma } from '@/lib/prisma';
export async function POST(req) {
  let event;
  try {
    event = stripe().webhooks.constructEvent(
      await req.text(),
      req.headers.get('stripe-signature'),
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  if (
    ![
      'customer.subscription.created',
      'customer.subscription.updated',
      'customer.subscription.deleted',
      'invoice.paid',
      'invoice.payment_failed',
    ].includes(event.type)
  )
    return new Response(null, { status: 204 });
  const customer = event.data.object.customer;
  if (!customer) return new Response(null, { status: 204 });
  try {
    await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE "stripeCustomer"=${customer} FOR UPDATE`;
        if (await tx.webhookReceipt.findUnique({ where: { id: event.id } })) return;
        const user = await tx.user.findUnique({ where: { stripeCustomer: customer } });
        if (!user) return;
        const subs = await stripe().subscriptions.list({
          customer,
          status: 'all',
          limit: 100,
          expand: ['data.latest_invoice'],
        });
        const sub = subs.data.find(
          (s) =>
            s.metadata.userId === user.id &&
            !['canceled', 'incomplete_expired'].includes(s.status) &&
            s.items.data.some((i) => i.price.id === process.env.STRIPE_PRICE_ID_SCALE),
        );
        const item = sub?.items.data.find((i) => i.price.id === process.env.STRIPE_PRICE_ID_SCALE);
        const until =
          sub?.status === 'active' && sub.latest_invoice?.status === 'paid' && item.current_period_end
            ? new Date(item.current_period_end * 1000)
            : null;
        await tx.user.update({
          where: { id: user.id },
          data: { subscription: sub?.id || null, planUntil: until },
        });
        await tx.webhookReceipt.create({ data: { id: event.id } });
      },
      { timeout: 20000 },
    );
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
