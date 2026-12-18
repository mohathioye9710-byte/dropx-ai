import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { merchant, denied } from '@/lib/access';
import { origin, makeState, domainOf } from '@/lib/shopify';
export async function GET(req) {
  const id = await merchant();
  if (!id) return denied();
  const domain = domainOf(new URL(req.url).searchParams.get('shop'));
  if (!domain || !process.env.SHOPIFY_CLIENT_ID || !process.env.SHOPIFY_CLIENT_SECRET)
    return NextResponse.redirect(origin() + '/settings?error=configuration');
  const nonce = randomBytes(32).toString('hex');
  const params = new URLSearchParams({
    client_id: process.env.SHOPIFY_CLIENT_ID,
    scope:
      'read_orders,write_orders,read_products,write_products,read_themes,write_themes,read_publications,write_publications',
    redirect_uri: origin() + '/api/shopify/callback',
    state: makeState(id, domain, nonce),
  });
  const r = NextResponse.redirect('https://' + domain + '/admin/oauth/authorize?' + params);
  r.cookies.set('shopify_nonce', nonce, {
    httpOnly: true,
    secure: origin().startsWith('https:'),
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  });
  return r;
}
