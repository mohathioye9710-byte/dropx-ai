import * as cheerio from 'cheerio';
import { https, plain } from './catalog.js';
function extractBalancedArray(source, startIndex) {
  const start = source.indexOf('[', startIndex);
  if (start === -1) return '';
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (!escaped && char === '"') quoted = false;
      escaped = !escaped && char === '\\';
      if (char !== '\\') escaped = false;
      continue;
    }
    if (char === '"') quoted = true;
    if (char === '[') depth += 1;
    if (char === ']') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  return '';
}

function aliOptions(html) {
  const optionSources = [html, html.replace(/\\"/g, '"').replace(/&quot;/g, '"')];
  const discoveredOptions = [];
  const addOption = (name, values) => {
    const cleanName = String(name || '')
      .replace(/\\u[0-9a-f]{4}/gi, '')
      .trim();
    const cleanValues = [
      ...new Set(
        values
          .map((value) =>
            String(value || '')
              .replace(/\\u[0-9a-f]{4}/gi, '')
              .trim(),
          )
          .filter((value) => value && value.length < 80),
      ),
    ];
    if (!cleanName || cleanValues.length === 0) return;
    const existing = discoveredOptions.find(
      (option) => option.name.toLowerCase() === cleanName.toLowerCase(),
    );
    if (existing) {
      existing.values = [...new Set([...existing.values, ...cleanValues])];
    } else {
      discoveredOptions.push({ name: cleanName, values: cleanValues });
    }
  };

  optionSources.forEach((source) => {
    // AliExpress SKU arrays contain nested image data, so a regular expression that stops at
    // the first closing bracket loses the values. Read the full balanced array instead.
    const propertyNames = source.matchAll(
      /"(?:skuPropertyName|propertyName|propertyNameDisplay|propertyNameTrans)"\s*:\s*"([^"\\]+)"/g,
    );
    for (const property of propertyNames) {
      const section = source.slice(property.index, property.index + 15000);
      const arrayMarker = section.match(/"(?:skuPropertyValues|propertyValues|values)"\s*:/);
      if (!arrayMarker) continue;
      const valuesBlock = extractBalancedArray(section, arrayMarker.index);
      const values = [
        ...valuesBlock.matchAll(
          /"(?:propertyValueDefinitionName|propertyValueDisplayName|propertyValueName|valueName|valueNameTrans)"\s*:\s*"([^"\\]+)"/g,
        ),
      ].map((match) => match[1]);
      addOption(property[1], values);
    }
  });

  return discoveredOptions.slice(0, 2);
}

function productNode($) {
  for (const node of $('script[type="application/ld+json"]').slice(0, 32)) {
    try {
      const raw = JSON.parse($(node).text());
      const nodes = [raw].flat().flatMap((o) => [o, ...[o?.['@graph'], o?.mainEntity].flat()]);
      const match = nodes.find((o) => [o?.['@type']].flat().includes('Product'));
      if (match) return match;
    } catch {}
  }
  return {};
}
function decode(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\\u002f|\\\//gi, '/')
    .replace(/&amp;/g, '&')
    .trim();
}
export function parseProduct(html, url) {
  const $ = cheerio.load(html);
  const meta = (key) =>
    $('meta[property="' + key + '"],meta[name="' + key + '"]')
      .first()
      .attr('content');
  const ali = /\.aliexpress\.(com|us)$/.test('.' + new URL(url).hostname);
  const alibaba = /\.alibaba\.com$/.test('.' + new URL(url).hostname);
  const product = productNode($);
  const embedded =
    ali || alibaba ? html.match(/"(?:subject|productTitle)"\s*:\s*"([^"]{4,500})"/)?.[1] : '';
  const title = plain(
    product.name ||
      embedded ||
      meta('og:title') ||
      $('#productTitle,.product-title,h1').first().text() ||
      $('title').text(),
    160,
  );
  if (
    !title ||
    /captcha|access denied|robot check|just a moment|security check|vérification de sécurité|^aliexpress(?:\.com)?$|^sign in/i.test(
      title,
    )
  )
    throw Error('Produit indisponible');
  const description = plain(
    String(
      product.description ||
        meta('og:description') ||
        $('#feature-bullets,.product-description,.product__description').first().text() ||
        meta('description') ||
        '',
    )
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' '),
    3000,
  );
  const photos = [
    product.image,
    meta('og:image'),
    meta('og:image:secure_url'),
    meta('twitter:image'),
    $('#landingImage,#imgBlkFront,.main-image img').first().attr('src'),
  ].flat();
  if (ali) {
    if (html.includes('"imagePathList"'))
      try {
        photos.push(
          ...JSON.parse(extractBalancedArray(html, html.indexOf('"imagePathList"')) || '[]').slice(
            0,
            10,
          ),
        );
      } catch {}
    if (!photos.some(Boolean))
      photos.push(...[...html.matchAll(/"imageUrl"\s*:\s*"([^"]+)"/g)].slice(0, 10).map((m) => m[1]));
  }
  if (alibaba)
    photos.push(
      ...[
        ...html.matchAll(
          /https:\/\/[^"'\s/]+\.alicdn\.com\/[^"'\s]*?kf\/[a-zA-Z0-9]+\.(?:jpeg|png|jpg|webp)/gi,
        ),
      ]
        .slice(0, 10)
        .map((m) => m[0]),
    );
  const images = [
    ...new Set(
      photos
        .map((v) => {
          const src = decode(v?.url || v?.contentUrl || v);
          if (!src || src.length > 2048) return '';
          try {
            return https(new URL(src, url).href);
          } catch {
            return '';
          }
        })
        .filter(Boolean),
    ),
  ].slice(0, 10);
  const offer = [product.offers].flat()[0] || {};
  const currency = plain(
    offer.priceCurrency || meta('product:price:currency') || meta('og:price:currency'),
    10,
  );
  const price = offer.price ?? offer.lowPrice ?? meta('product:price:amount') ?? meta('og:price:amount');
  const range = offer.lowPrice != null && offer.highPrice != null && offer.lowPrice !== offer.highPrice;
  const raw =
    price != null
      ? String(price) + (range ? ' – ' + offer.highPrice : '') + (currency ? ' ' + currency : '')
      : $('.a-price .a-offscreen,.product-price,.price').first().text().trim() ||
        html.match(
          /"(?:formatedActivityPrice|formatedPrice|formatedAmount|minPrice|price)"\s*:\s*"([^"]{1,55})"/,
        )?.[1] ||
        '';
  const sourcePrice = plain(raw, 80);
  const options = ali ? aliOptions(html) : [];
  return {
    title,
    description,
    images,
    options,
    sourcePrice,
    sourceDate: new Date().toISOString().slice(0, 10),
    url,
  };
}
