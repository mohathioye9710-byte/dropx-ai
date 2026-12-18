import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProduct } from '../src/lib/productImport.js';
import {
  writingInput,
  briefKey,
  readCopy,
  scenario,
  shopDescription,
  readiness,
} from '../src/lib/productStory.js';
import { catalogOf, publicCatalog, saleDetails } from '../src/lib/catalog.js';
import { speechSettings } from '../src/lib/voice.mjs';
import { buildSrt } from '../src/lib/videoPipeline.mjs';
const shop = 'https://exemple.myshopify.com/products/lampe';
const p = {
  sourceTitle: 'Lampe de lecture',
  title: 'Lampe',
  description: 'Pour lire le soir',
  facts: 'Lampe à pince',
  language: 'Français',
  audience: 'Clients du soir',
  angle: 'Lecture',
  objection: 'Quelle pile ?',
  images: ['https://exemple.com/image.png'],
  packs: false,
  stock: 3,
  price: 10000,
  storeName: 'Sama',
  merchantPhone: '771112233',
  hook: 'Une lumière pour lire',
  benefits: ['Se fixe à la page'],
  faq: [{ question: 'Fixation ?', answer: 'Pince <large>' }],
  adCost: 1000,
  supplierCost: 4000,
  transit: 500,
  packaging: 100,
  waveFee: 100,
  orangeFee: 200,
  returnCost: 200,
  loss: 20,
  options: [{ name: 'Couleur', values: ['Bleu', 'Gris'] }],
};
test('Import JSON-LD • devise, couverture et prix sans supposer le marché', () => {
  const data = {
    '@graph': [
      {
        '@type': 'Product',
        name: 'Lampe',
        description: '<b>Test</b> en français',
        image: [{ url: '/lampe.jpg' }, '//cdn.example.org/2.jpg'],
        offers: { lowPrice: 4, highPrice: 6, priceCurrency: 'EUR' },
      },
    ],
  };
  const r = parseProduct(
    '<script type="application/ld+json">' + JSON.stringify(data) + '</script>',
    shop,
  );
  assert.equal(r.sourcePrice, '4 – 6 EUR');
  assert.equal(r.description, 'Test en français');
  assert.equal(r.images[0], 'https://exemple.myshopify.com/lampe.jpg');
  assert.equal(r.price, undefined);
  assert.throws(() => parseProduct('<title>Robot Check</title>', shop));
});
test('Import AliExpress • prix brut et variantes imbriquées', () => {
  const r = parseProduct(
    '<title>Une lampe</title><script>{"imagePathList":["https://img.example.org/l.jpg"],"minPrice":"5.40","skuPropertyName":"Taille","skuPropertyValues":[{"propertyValueName":"L"},{"propertyValueName":"XL"}]}</script>',
    'https://fr.aliexpress.com/item/123.html',
  );
  assert.equal(r.sourcePrice, '5.40');
  assert.deepEqual(r.options, [{ name: 'Taille', values: ['L', 'XL'] }]);
  assert.equal(r.images.length, 1);
});
test('Le brief privé change les consignes et reste absent du catalogue et du HTML', () => {
  assert.deepEqual(Object.keys(writingInput(p)), [
    'title',
    'facts',
    'language',
    'audience',
    'angle',
    'objection',
  ]);
  assert.notEqual(briefKey(p), briefKey({ ...p, audience: '' }));
  const c = publicCatalog(catalogOf(p)),
    html = shopDescription(c, shop);
  for (const word of [p.audience, p.objection, 'supplierCost', 'merchantPhoneSecret'])
    assert.ok(!JSON.stringify(c).includes(word) && !html.includes(word));
  assert.ok(
    html.includes('Pince &lt;large&gt;') && html.includes(p.hook) && html.includes(p.benefits[0]),
  );
  assert.ok(readiness({ ...p, audience: '' }, true).every((row) => row.ok));
  assert.equal(readiness(p, false).filter((row) => !row.ok).length, 1);
  assert.throws(() => readCopy({ usage: p, details: {} }));
  assert.equal(readCopy({ usage: p, details: p, missing: ['Poids'] }).versions.length, 2);
});
test('Lots facultatifs • index de variante, refus et encaissement', () => {
  const c = { ...catalogOf(p), variants: ['bleu', 'gris'] };
  const b = {
    customerName: 'Test',
    customerPhone: '771112233',
    customerAddress: 'Rue',
    paymentMethod: 'Wave',
    zoneId: 'dakar_centre',
    variant: 1,
    units: 1,
    expectedTotal: 11500,
  };
  assert.equal(saleDetails(c, b).shopifyVariant, 'gris');
  assert.throws(() => saleDetails(c, { ...b, units: 2, expectedTotal: 18500 }));
  const rows = scenario(p, 'dakar_centre', 'Wave');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].gain, 4300);
  assert.equal(rows[0].expected, 2880);
  assert.equal(scenario({ ...p, packs: true }, 'dakar_centre', 'Espèces').length, 3);
});
test('Voix et fichier de sous-titres horodaté', () => {
  assert.equal(speechSettings('wo').language_code, 'wo');
  assert.equal(speechSettings('fr').model_id, 'eleven_multilingual_v2');
  const characters = Array.from('Nanga def ? Ça va.');
  const alignment = {
    characters,
    character_start_times_seconds: characters.map((_, i) => i / 10),
    character_end_times_seconds: characters.map((_, i) => (i + 1) / 10),
  };
  assert.match(buildSrt(alignment), /00:00:00,000 --> 00:00:01,100\nNanga def \?\n\n2/);
  assert.ok(buildSrt(alignment).includes('Ça va.'));
});

test('Modèle OpenAI réglable et température adaptée', async () => {
  const { textModel, sampling } = await import('../src/lib/ai.js');
  assert.equal(textModel('PRODUCT', { OPENAI_MODEL: 'gpt-5.4' }), 'gpt-5.4');
  assert.equal(textModel('PRODUCT', { OPENAI_MODEL: 'gpt-5.4', OPENAI_PRODUCT_MODEL: 'autre' }), 'autre');
  assert.equal(textModel('ADS', {}), 'gpt-5.4');
  assert.deepEqual(sampling('gpt-5.4', 0.7), {});
  assert.deepEqual(sampling('gpt-4.1', 0.7), { temperature: 0.7 });
});

test('E-mail du code : HTML soigné, texte brut et adresse échappée', async () => {
  const { codeEmail } = await import('../src/lib/codeEmail.js');
  const m = codeEmail({ code: '042917', email: 'a<b>@example.invalid', site: 'https://dropx-ai.vercel.app/' });
  assert.equal(m.subject, '042917 est ton code DropX');
  assert.match(m.text, /042917/);
  assert.equal((m.html.match(/>\d<\/div>/g) || []).length, 6);
  assert.ok(!m.html.includes('a<b>'));
  assert.match(m.html, /href="https:\/\/dropx-ai\.vercel\.app"/);
  assert.ok(!codeEmail({ code: '1', email: 'x@y.z', site: 'javascript:alert(1)' }).html.includes('javascript:'));
});

test('Administrateurs définis par ADMIN_EMAILS', async () => {
  const { isAdmin } = await import('../src/lib/admin.js');
  const env = { ADMIN_EMAILS: 'Boss@Example.com, autre@example.com' };
  assert.equal(isAdmin('boss@example.com', env), true);
  assert.equal(isAdmin(' BOSS@example.com ', env), true);
  assert.equal(isAdmin('client@example.com', env), false);
  assert.equal(isAdmin('boss@example.com', {}), false);
  assert.equal(isAdmin('', env), false);
});
