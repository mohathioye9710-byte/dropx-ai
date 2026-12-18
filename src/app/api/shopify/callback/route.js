import { NextResponse } from 'next/server';
import { merchant, denied } from '@/lib/access';
import { origin, validCallback, seal, graph } from '@/lib/shopify';
import { prisma } from '@/lib/prisma';
export async function GET(req) {
  const id = await merchant();
  if (!id) return denied();
  const params = new URL(req.url).searchParams;
  function finish(query) {
    const res = NextResponse.redirect(origin() + '/settings?' + query);
    res.cookies.delete('shopify_nonce');
    return res;
  }
  try {
    if (!validCallback(params, req.cookies.get('shopify_nonce')?.value, id))
      return finish('error=validation');
    const domain = params.get('shop');
    const response = await fetch('https://' + domain + '/admin/oauth/access_token', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.SHOPIFY_CLIENT_ID,
        client_secret: process.env.SHOPIFY_CLIENT_SECRET,
        code: params.get('code'),
      }),
    });
    const { access_token: token } = await response.json();
    if (!response.ok || !token) return finish('error=autorisation');
    const { shop } = await graph({ domain, token }, '{shop{myshopifyDomain currencyCode}}');
    if (shop.myshopifyDomain !== domain || shop.currencyCode !== 'XOF') return finish('error=devise');
    const data = { status: 'connected', keyData: seal(id, domain, token) };
    await prisma.$transaction(async (tx) => {
      await tx.listing.updateMany({
        where: { userId: id, domain: { not: domain } },
        data: { published: false },
      });
      await tx.integration.upsert({
        where: { userId_platform: { userId: id, platform: 'shopify' } },
        create: { userId: id, platform: 'shopify', ...data },
        update: data,
      });
    });
    return finish('shopify=connected');
  } catch {
    return finish('error=connexion');
  }
}
