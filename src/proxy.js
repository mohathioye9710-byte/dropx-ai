import { NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
export async function proxy(request) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.sub || !Number.isInteger(token.ver)) {
    const url = new URL('/login', request.url);
    url.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
export const config = {
  matcher: [
    '/orders',
    '/analytics',
    '/settings',
    '/stores',
    '/shopify',
    '/store-design',
    '/social',
    '/generate',
    '/preview',
    '/analyzer',
    '/ads',
  ],
};
