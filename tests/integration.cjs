// Essai local sur une base de test préparée à part. Aucun appel à une boutique réelle.
const { Client } = require('pg'),
  crypto = require('node:crypto'),
  assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const connectionString = process.env.DROPX_TEST_DATABASE_URL;
if (!connectionString)
  throw Error(
    'Configure DROPX_TEST_DATABASE_URL pour une base PostgreSQL locale dédiée nommée dropx_test.',
  );
const dest = new URL(connectionString);
if (
  dest.protocol !== 'postgresql:' ||
  dest.hostname !== '127.0.0.1' ||
  dest.pathname !== '/dropx_test' ||
  dest.search
)
  throw Error('Utilise uniquement une base locale dropx_test sans paramètres.');
const secret = crypto.randomBytes(32).toString('hex');
const base = 'http://127.0.0.1:3187';
const c = new Client({ connectionString });
const runId = crypto.randomUUID();
const emails = ['a', 'b'].map((n) => n + runId + '@example.invalid');
const env = {
  ...process.env,
  POSTGRES_URL: connectionString,
  DATABASE_URL: connectionString,
  NEXTAUTH_SECRET: secret,
  NEXTAUTH_URL: base,
  NEXT_PUBLIC_APP_URL: base,
  DROPX_BILLING_ENABLED: 'false',
  NEXT_TELEMETRY_DISABLED: '1',
};
const start = async () => {
  const p = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3187'],
    { env, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] },
  );
  await new Promise((ok, fail) => {
    p.stdout.on('data', (d) => {
      if (d.toString().includes('Ready')) ok();
    });
    p.once('exit', () => fail(Error('next failed')));
  });
  return p;
};
const call = (url, cookie = '', body, method = body ? 'POST' : 'GET') =>
  fetch(base + url, {
    method,
    headers: { cookie, 'Content-Type': 'application/json' },
    redirect: 'manual',
    body: body ? JSON.stringify(body) : undefined,
  });
async function login(email) {
  const code = String(crypto.randomInt(100000, 999999));
  const digest = crypto
    .createHmac('sha256', secret)
    .update('otp:' + email + ':' + code)
    .digest('hex');
  await c.query(
    'INSERT INTO "Verification"(email,digest,expires) VALUES ($1,$2,now()+interval \'5 minutes\') ON CONFLICT(email) DO UPDATE SET digest=excluded.digest,expires=excluded.expires,attempts=0',
    [email, digest],
  );
  const csrf = await call('/api/auth/csrf');
  const cookie = csrf.headers
    .getSetCookie()
    .map((s) => s.split(';')[0])
    .join('; ');
  const token = (await csrf.json()).csrfToken;
  const r = await call('/api/auth/callback/credentials', cookie, {
    email,
    code,
    csrfToken: token,
    json: 'true',
  });
  const session = r.headers
    .getSetCookie()
    .find((s) => s.includes('session-token='))
    ?.split(';')[0];
  assert.ok(session, 'session');
  const info = await (await call('/api/auth/session', session)).json();
  assert.equal(info.user.email, email);
  assert.equal(
    (await c.query('select count(*) from "Verification" where email=$1', [email])).rows[0].count,
    '0',
  );
  return { session, id: info.user.id };
}
async function scenarios() {
  const { session: a, id } = await login(emails[0]);
  const { session: b } = await login(emails[1]);
  console.log('Connexion et consommation des codes OK');
  for (const p of [
    '/orders',
    '/ads',
    '/preview',
    '/settings',
    '/stores',
    '/analytics',
    '/analyzer',
    '/store-design',
    '/social',
    '/',
  ]) {
    if (p !== '/') assert.equal((await call(p)).status, 307, p);
    const resp = await call(p, a);
    assert.equal(resp.status, 200, p);
    const html = await resp.text();
    assert.ok(!html.includes('NEXT_HTTP_ERROR_FALLBACK') && !html.includes('data-dgst='), p);
  }
  console.log('Pages et redirections OK');
  for (const p of [
    'orders/cod',
    'profile',
    'integrations',
    'stores',
    'analytics',
    'creatives/music',
    'creatives/avatar-video',
  ])
    assert.equal((await call('/api/' + p)).status, 401, p);
  const d = await (await call('/api/store/generate', a, { storeData: { title: 'Brouillon A' } })).json();
  assert.ok(d.id);
  assert.equal((await (await call('/api/store/generate?id=' + d.id, b)).json()).activity, null);
  const l = crypto.randomUUID();
  const cat = {
    price: 10900,
    stock: 10,
    title: 'Test',
    options: [],
    variants: ['v1', 'v2', 'v3'],
    supplierCost: 100,
    transit: 100,
    packaging: 0,
    adCost: 100,
  };
  await c.query(
    'INSERT INTO "Listing"(id,"userId",domain,catalog,published,"updatedAt") VALUES($1,$2,$3,$4,true,now())',
    [l, id, 'test.invalid', cat],
  );
  const order = {
    listingId: l,
    requestId: crypto.randomUUID(),
    customerName: 'Test',
    customerPhone: '77' + crypto.randomInt(1000000, 9999999),
    customerAddress: 'Test',
    zoneId: 'autre',
    units: 3,
    variant: 0,
    expectedTotal: 29600,
    paymentMethod: 'Espèces',
  };
  const post = () => call('/api/orders/cod', '', order);
  const results = await Promise.all([post(), post()]);
  const [one, two] = await Promise.all(results.map((r) => r.json()));
  assert.ok(one.id && one.id === two.id, JSON.stringify([one, two]));
  assert.ok(!one.supplierCost);
  assert.equal(
    (await call('/api/orders/cod', '', { ...order, customerName: 'Changement' })).status,
    409,
  );
  assert.equal(
    (await call('/api/orders/cod', '', { ...order, requestId: crypto.randomUUID(), expectedTotal: 100 }))
      .status,
    400,
  );
  assert.equal((await call('/api/stores', b, { id: l }, 'PATCH')).status, 409);
  assert.equal((await call('/api/stores', a, { id: l }, 'PATCH')).status, 200);
  assert.equal(
    (await call('/api/orders/cod', '', { ...order, requestId: crypto.randomUUID() })).status,
    409,
  );
  assert.equal((await call('/api/orders/shopify', a, {})).status, 409);
  assert.equal((await call('/api/orders/shopify', '', {})).status, 401);
  assert.equal(
    (await c.query('select catalog from "Listing" where id=$1', [l])).rows[0].catalog.stock,
    7,
  );
  assert.equal(
    (await call('/api/orders/cod', b, { orderId: one.id, status: 'LIVRE' }, 'PATCH')).status,
    404,
  );
  const query = await call('/api/orders/cod?q=test', a);
  assert.equal(query.status, 200);
  assert.ok((await query.json()).orders.some((r) => r.id === one.id));
  assert.equal(
    (await call('/api/orders/cod', a, { orderId: one.id, status: 'LIVRE', paid: true }, 'PATCH')).status,
    200,
  );
  const report = await (await call('/api/analytics', a)).json();
  assert.ok(report.now.revenue >= 29600);
  console.log('Isolation, stock, prix, double envoi, suspension, recherche et encaissements OK');
  return one.id;
}

async function main() {
  await c.connect();
  const srv = await start();
  let saleId;
  try {
    saleId = await scenarios();
  } finally {
    srv.kill();
  }
  const again = await start();
  try {
    assert.equal((await fetch(base + '/inspirations')).status, 200);
    assert.equal(
      (await c.query('SELECT * FROM "Sale" WHERE id=$1 and paid=true', [saleId])).rowCount,
      1,
    );
    console.log('Persistance après redémarrage OK');
  } finally {
    again.kill();
  }
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => c.end());
