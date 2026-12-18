import { allowed, pageFetch } from '@/lib/imports';
import { guard } from '@/lib/access';
import { parseProduct } from '@/lib/productImport';
export async function POST(req) {
  const access = await guard(req, 'ai');
  if (access.error) return access.error;
  const { url } = (await req.json().catch(() => null)) || {};
  if (typeof url !== 'string' || !allowed(url))
    return Response.json(
      {
        error:
          'Colle un lien produit HTTPS AliExpress, Alibaba, Amazon FR/US, CJdropshipping ou myshopify.com.',
      },
      { status: 400 },
    );
  const u = new URL(url);
  // Omettre les paramètres de suivi et de session des sources enregistrées.
  const id = u.pathname.match(/\/item\/(\d+)/)?.[1];
  const ali = /\.aliexpress\.(com|us)$/.test('.' + u.hostname);
  const source = ali && id ? 'https://www.aliexpress.com/item/' + id + '.html' : u.origin + u.pathname;
  const candidates = [source];
  if (ali && id) candidates.push('https://m.aliexpress.com/item/' + id + '.html');
  if (process.env.SCRAPER_API_KEY)
    candidates.push(
      'https://api.scraperapi.com?' +
        new URLSearchParams({ api_key: process.env.SCRAPER_API_KEY, url: source, premium: 'true' }),
    );
  let product;
  for (const page of candidates) {
    try {
      const response = await pageFetch(page, {
        cache: 'no-store',
        headers: { Accept: 'text/html', 'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.5' },
      });
      if (!response.ok) continue;
      const result = parseProduct(await response.text(), source);
      if (!result.images.length && !result.description && !result.sourcePrice) continue;
      if (!product || result.images.length > product.images.length) product = result;
      if (product.images.length) break;
    } catch {}
  }
  if (!product)
    return Response.json(
      { error: 'Aucune fiche fiable trouvée. Vérifie le lien ou saisis les informations ci-dessous.' },
      { status: 422 },
    );
  return Response.json({ product });
}
