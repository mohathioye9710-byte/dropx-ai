import { merchant, denied } from '@/lib/access';
import { connection, origin, graph } from '@/lib/shopify';
import { prisma } from '@/lib/prisma';
import { catalogOf } from '@/lib/catalog';
import { bundles, combinations } from '@/lib/senegalCod';

import { shopDescription, readiness } from '@/lib/productStory';
export async function POST(req) {
  const userId = await merchant();
  if (!userId) return denied();
  const { id } = (await req.json().catch(() => null)) || {};
  if (!id || typeof id !== 'string') return Response.json({ error: 'Fiche requise.' }, { status: 400 });
  const draft = await prisma.activity.findFirst({ where: { id, userId, type: 'DRAFT' } });
  const shop = await connection(userId);
  if (!id || !draft || !shop)
    return Response.json({ error: 'Enregistre la fiche et connecte Shopify.' }, { status: 400 });
  if (!origin().startsWith('https:'))
    return Response.json(
      { error: 'Configure une adresse publique HTTPS avant publication.' },
      { status: 400 },
    );
  let c;
  try {
    c = catalogOf(draft.metadata);
    const problem = readiness(draft.metadata, true).find((x) => !x.ok);
    if (problem) throw Error('À vérifier • ' + problem.label);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
  try {
    const previous = await prisma.listing.findUnique({ where: { id } });
    if (previous && previous.domain !== shop.domain)
      return Response.json({ error: 'Duplique ce brouillon pour une autre boutique.' }, { status: 409 });
    const conflict = () =>
      Response.json(
        { error: 'La fiche ou le stock a changé. Recharge et vérifie la quantité avant de republier.' },
        { status: 409 },
      );
    if (
      previous &&
      (previous.userId !== userId || previous.updatedAt.toISOString() !== draft.metadata.revision)
    )
      return conflict();
    const info = await graph(
      shop,
      '{shop{currencyCode} publications(first:50){nodes{id catalog{title}}}}',
    );
    const channel = info.publications.nodes.find((p) =>
      process.env.SHOPIFY_PUBLICATION_ID
        ? p.id === process.env.SHOPIFY_PUBLICATION_ID
        : ['Online Store', 'Boutique en ligne'].includes(p.catalog?.title),
    );
    if (info.shop.currencyCode !== 'XOF' || !channel) throw Error();
    const url = origin() + '/boutique/' + encodeURIComponent(id);
    const options = [
      ...c.options,
      { name: 'Offre', values: bundles(c.price, c.packs).map((b) => b.title) },
    ];
    const variants = combinations(c.options).flatMap((values) =>
      bundles(c.price, c.packs).map((b) => ({
        price: String(b.price),
        optionValues: [...values, b.title].map((name, i) => ({ name, optionName: options[i].name })),
      })),
    );
    const handle = 'dropx-' + id.toLowerCase();
    const descriptionHtml = shopDescription(c, url);
    const input = {
      title: c.title,
      handle,
      descriptionHtml,
      status: 'ACTIVE',
      files: c.images.map((originalSource) => ({ originalSource, contentType: 'IMAGE' })),
      productOptions: options.map((o) => ({ name: o.name, values: o.values.map((name) => ({ name })) })),
      variants,
    };
    const { productSet: result } = await graph(
      shop,
      `mutation Publish($input:ProductSetInput!,$identifier:ProductSetIdentifiers!){
 productSet(input:$input,identifier:$identifier,synchronous:true){product{id variants(first:100){nodes{id selectedOptions{name value}}}} userErrors{message}}}`,
      { input, identifier: previous?.productId ? { id: previous.productId } : { handle } },
    );
    if (result.userErrors.length || !result.product) throw Error();
    const productId = result.product.id;
    c.variants = variants.map(
      (v) =>
        result.product.variants.nodes.find((row) =>
          v.optionValues.every((o) =>
            row.selectedOptions.some((x) => x.name === o.optionName && x.value === o.name),
          ),
        )?.id,
    );
    if (!c.variants.every(Boolean)) throw Error();
    const { publishablePublish } = await graph(
      shop,
      'mutation Show($id:ID!,$pub:ID!){publishablePublish(id:$id,input:[{publicationId:$pub}]){userErrors{message}}}',
      { id: productId, pub: channel.id },
    );
    if (publishablePublish.userErrors.length) throw Error();
    const data = { domain: shop.domain, productId, catalog: c, published: true };
    // A checkout can commit while the Shopify calls are in flight.
    const updatedAt = new Date();
    if (previous) {
      const saved = await prisma.listing.updateMany({
        where: { id, userId, updatedAt: previous.updatedAt },
        data: { ...data, updatedAt },
      });
      if (!saved.count) return conflict();
    } else await prisma.listing.create({ data: { id, userId, ...data, updatedAt } });
    return Response.json({ success: true, url, revision: updatedAt });
  } catch {
    return Response.json(
      {
        error:
          'Publication non confirmée. Vérifie le produit Shopify, le canal Boutique en ligne et les autorisations avant de réessayer.',
      },
      { status: 502 },
    );
  }
}
