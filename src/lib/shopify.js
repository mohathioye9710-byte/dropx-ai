import { createHmac, createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from 'node:crypto';
import { prisma } from './prisma';
export const version = '2026-10';
export function domainOf(input) {
  const domain = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/^https:\/\//, '')
    .replace(/\/$/, '');
  return /^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.myshopify\.com$/.test(domain) ? domain : null;
}
export const origin = () => new URL(process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL).origin;
const mac = (value, secret = process.env.NEXTAUTH_SECRET) =>
  createHmac('sha256', secret).update(value).digest('hex');
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export function makeState(userId, domain, nonce) {
  return mac(JSON.stringify([userId, domain, nonce]));
}
export function validCallback(params, nonce, userId) {
  const shop = domainOf(params.get('shop'));
  const sig = params.get('hmac') || '',
    state = params.get('state') || '';
  if (
    !nonce ||
    !shop ||
    shop !== params.get('shop') ||
    !params.get('code') ||
    !/^\w{64}$/.test(state) ||
    !/^[a-f0-9]{64}$/.test(sig) ||
    !Number.isFinite(+params.get('timestamp')) ||
    Math.abs(Date.now() / 1000 - Number(params.get('timestamp'))) > 600
  )
    return false;
  const sorted = new URLSearchParams(params);
  sorted.delete('hmac');
  sorted.sort();
  if (new Set(params.keys()).size !== params.size) return false;
  return (
    same(state, makeState(userId, shop, nonce)) &&
    same(sig, mac(sorted.toString(), process.env.SHOPIFY_CLIENT_SECRET))
  );
}
function key(userId, domain) {
  return Buffer.from(
    mac(
      'vault:' + userId + ':' + domain,
      process.env.SHOPIFY_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET,
    ),
    'hex',
  );
}
export function seal(userId, domain, token) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key(userId, domain), iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return JSON.stringify({
    domain,
    box: Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64'),
  });
}
export async function connection(userId, client = prisma) {
  const row = await client.integration.findUnique({
    where: { userId_platform: { userId, platform: 'shopify' } },
  });
  if (row?.status !== 'connected') return null;
  try {
    const { domain, box } = JSON.parse(row.keyData);
    if (!domainOf(domain) || domain !== domainOf(domain) || !box) return null;
    const data = Buffer.from(box, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key(userId, domain), data.subarray(0, 12));
    decipher.setAuthTag(data.subarray(12, 28));
    const token = Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString();
    return { domain, token };
  } catch {
    // A legacy connection or a rotated key requires a new authorization.
    return null;
  }
}
export async function graph(shop, query, variables = {}) {
  const domain = domainOf(shop.domain);
  if (!domain) throw Error('Boutique invalide');
  const r = await fetch('https://' + domain + '/admin/api/' + version + '/graphql.json', {
    method: 'POST',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': shop.token },
    body: JSON.stringify({ query, variables }),
  });
  if (!r.ok) throw Error('Shopify indisponible');
  const { data, errors } = await r.json();
  if (errors?.length || !data) throw Error('Requête Shopify refusée');
  return data;
}
