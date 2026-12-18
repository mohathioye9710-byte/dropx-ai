const suppliers = [
  'aliexpress.com',
  'aliexpress.us',
  'alibaba.com',
  'amazon.fr',
  'amazon.com',
  'cjdropshipping.com',
  'myshopify.com',
];
export function allowed(url) {
  try {
    const u = new URL(url);
    return (
      u.protocol === 'https:' &&
      !u.port &&
      !u.username &&
      !u.password &&
      url.length <= 3000 &&
      suppliers.some((d) => u.hostname === d || u.hostname.endsWith('.' + d))
    );
  } catch {
    return false;
  }
}
export async function pageFetch(url, opts = {}) {
  if (!allowed(url) && new URL(url).origin !== 'https://api.scraperapi.com')
    throw Error('Fournisseur inconnu');
  const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(15000), redirect: 'error' });
  if (!res.ok || !res.body) return res;
  const reader = res.body.getReader();
  let size = 0;
  return new Response(
    new ReadableStream({
      async pull(controller) {
        const { value, done } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        size += value.length;
        if (size > 5000000) {
          await reader.cancel();
          controller.error(Error('Page trop volumineuse'));
          return;
        }
        controller.enqueue(value);
      },
    }),
    { status: res.status, headers: res.headers },
  );
}
