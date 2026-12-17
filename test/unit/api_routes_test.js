const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../../src/api/server');

describe('HTTP API (сервіси підмінені)', () => {
  let server;
  let base;
  let calls;
  let stubs;

  const stub = (name, result) => {
    stubs[name] = async (...args) => {
      calls.push({ name, args });
      return typeof result === 'function' ? result(...args) : result;
    };
  };

  const names = [
    'getCatalog', 'getUserLibrary', 'getUserOrders', 'getAppReviews',
    'getTopGamesByCategory', 'getMonthlyRevenueByCategory', 'createPurchase', 'createReview',
    'updateAppWithOptimisticLock', 'refundOrder', 'deleteUncompletedOrder', 'deactivateUser',
  ];

  const request = async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, headers: res.headers, json: text ? JSON.parse(text) : null };
  };

  before(async () => {
    stubs = {};
    server = createServer({ services: new Proxy({}, { get: (_t, name) => (...a) => stubs[name](...a) }), logger: { log() {}, error() {} } });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => new Promise((resolve) => server.close(resolve)));

  beforeEach(() => {
    calls = [];
    stubs = {};
    for (const n of names) stub(n, { ok: n });
  });

  it('GET /health', async () => {
    const res = await request('GET', '/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.json, { status: 'ok' });
  });

  it('GET /api/apps передає розібрані параметри в getCatalog', async () => {
    stub('getCatalog', { items: [], total: 0, limit: 5, offset: 0 });
    const res = await request('GET', '/api/apps?categoryId=3&minPrice=10.5&maxPrice=60&limit=5&offset=10');
    assert.equal(res.status, 200);
    assert.deepEqual(calls[0].args[0], {
      categoryId: 3, minPrice: '10.5', maxPrice: '60', limit: 5, offset: 10,
    });
  });

  it('GET /api/apps без параметрів не додає зайвих значень', async () => {
    await request('GET', '/api/apps');
    assert.deepEqual(calls[0].args[0], {
      categoryId: undefined, minPrice: undefined, maxPrice: undefined, limit: undefined, offset: undefined,
    });
  });

  it('GET /api/apps з некоректним параметром -> 400 і сервіс не викликається', async () => {
    for (const q of ['categoryId=abc', 'limit=-1', 'minPrice=abc', 'offset=1.5']) {
      const res = await request('GET', `/api/apps?${q}`);
      assert.equal(res.status, 400, q);
      assert.ok(res.json.error.message);
    }
    assert.equal(calls.length, 0);
  });

  it('GET /api/users/:id/library', async () => {
    await request('GET', '/api/users/7/library?limit=2&offset=4');
    assert.equal(calls[0].name, 'getUserLibrary');
    assert.equal(calls[0].args[0], 7);
    assert.deepEqual(calls[0].args[1], { limit: 2, offset: 4 });
  });

  it('GET /api/users/abc/library -> 400', async () => {
    const res = await request('GET', '/api/users/abc/library');
    assert.equal(res.status, 400);
  });

  it('GET /api/users/:id/orders перевіряє статус', async () => {
    await request('GET', '/api/users/3/orders?status=completed');
    assert.equal(calls[0].args[1].status, 'completed');
    const bad = await request('GET', '/api/users/3/orders?status=wrong');
    assert.equal(bad.status, 400);
  });

  it('GET /api/apps/:id/reviews розбирає isRecommended', async () => {
    await request('GET', '/api/apps/9/reviews?isRecommended=false');
    assert.equal(calls[0].args[0], 9);
    assert.equal(calls[0].args[1].isRecommended, false);
    const bad = await request('GET', '/api/apps/9/reviews?isRecommended=maybe');
    assert.equal(bad.status, 400);
  });

  it('GET /api/reports/top-games', async () => {
    stub('getTopGamesByCategory', [{ title: 'A' }]);
    const res = await request('GET', '/api/reports/top-games?topN=2&minRevenue=100');
    assert.deepEqual(res.json, { items: [{ title: 'A' }] });
    assert.deepEqual(calls[0].args[0], { topN: 2, minRevenue: 100 });
  });

  it('GET /api/reports/monthly-revenue вимагає from і to', async () => {
    const missing = await request('GET', '/api/reports/monthly-revenue?from=2026-01-01');
    assert.equal(missing.status, 400);

    stub('getMonthlyRevenueByCategory', []);
    const res = await request('GET', '/api/reports/monthly-revenue?from=2026-01-01&to=2026-04-01&minRevenue=55');
    assert.equal(res.status, 200);
    assert.deepEqual(res.json, { items: [] });
    const arg = calls[calls.length - 1].args[0];
    assert.ok(arg.from instanceof Date && arg.to instanceof Date);
    assert.equal(arg.minRevenue, 55);
  });

  it('POST /api/orders -> 201 і передає поля в createPurchase', async () => {
    stub('createPurchase', { order_id: 1 });
    const res = await request('POST', '/api/orders', {
      buyerId: 1, appIds: [1, 2], paymentMethod: 'paypal', зайве: 'ігнорується',
    });
    assert.equal(res.status, 201);
    assert.deepEqual(res.json, { order_id: 1 });
    assert.deepEqual(calls[0].args[0], {
      buyerId: 1, receiverId: undefined, appIds: [1, 2], paymentMethod: 'paypal',
    });
  });

  it('POST /api/reviews -> 201', async () => {
    stub('createReview', { review_id: 5 });
    const res = await request('POST', '/api/reviews', { userId: 1, appId: 2, isRecommended: true, content: 'ок' });
    assert.equal(res.status, 201);
    assert.deepEqual(calls[0].args[0], { userId: 1, appId: 2, isRecommended: true, content: 'ок' });
  });

  it('PATCH /api/apps/:id передає версію і зміни', async () => {
    await request('PATCH', '/api/apps/4', { expectedVersion: 2, price: '19.99' });
    assert.equal(calls[0].args[0], 4);
    assert.equal(calls[0].args[1], 2);
    assert.deepEqual(calls[0].args[2], { price: '19.99', is_available: undefined });
  });

  it('PATCH без price і is_available -> 400', async () => {
    const res = await request('PATCH', '/api/apps/4', { expectedVersion: 2 });
    assert.equal(res.status, 400);
    assert.equal(calls.length, 0);
  });

  it('POST /api/orders/:id/refund', async () => {
    await request('POST', '/api/orders/8/refund', { userId: 3 });
    assert.deepEqual(calls[0].args[0], { orderId: 8, userId: 3 });
  });

  it('DELETE /api/orders/:id і DELETE /api/users/:id', async () => {
    const a = await request('DELETE', '/api/orders/6');
    assert.equal(a.status, 200);
    assert.equal(calls[0].name, 'deleteUncompletedOrder');
    assert.equal(calls[0].args[0], 6);

    const b = await request('DELETE', '/api/users/2');
    assert.equal(b.status, 200);
    assert.equal(calls[1].name, 'deactivateUser');
    assert.equal(calls[1].args[0], 2);
  });

  it('помилки сервісів перетворюються на HTTP-статуси', async () => {
    const cases = [
      ['Покупця не знайдено або акаунт видалено', 404],
      ['Ви вже залишили відгук на цю гру', 409],
      ['Кошик порожній', 400],
      ['Недостатньо коштів на гаманці', 422],
    ];
    for (const [message, status] of cases) {
      stub('createPurchase', () => { throw new Error(message); });
      const res = await request('POST', '/api/orders', { buyerId: 1, appIds: [1], paymentMethod: 'paypal' });
      assert.equal(res.status, status, message);
      assert.equal(res.json.error.message, message);
      assert.equal(res.json.error.status, status);
    }
  });

  it('внутрішні помилки -> 500 без технічних деталей', async () => {
    stub('getCatalog', () => { throw new TypeError('секретна деталь'); });
    const res = await request('GET', '/api/apps');
    assert.equal(res.status, 500);
    assert.doesNotMatch(JSON.stringify(res.json), /секретна/);
  });

  it('BigInt у відповіді серіалізується в число', async () => {
    stub('getTopGamesByCategory', [{ sales: 10n }]);
    const res = await request('GET', '/api/reports/top-games');
    assert.deepEqual(res.json, { items: [{ sales: 10 }] });
  });

  it('невідомий маршрут -> 404', async () => {
    const res = await request('GET', '/api/nothing');
    assert.equal(res.status, 404);
  });

  it('неправильний метод -> 405 із заголовком Allow', async () => {
    const res = await request('PUT', '/api/apps');
    assert.equal(res.status, 405);
    assert.equal(res.headers.get('allow'), 'GET');
  });

  it('некоректний JSON і не-об’єкт у тілі -> 400', async () => {
    const raw = await fetch(base + '/api/reviews', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops',
    });
    assert.equal(raw.status, 400);

    const arr = await request('POST', '/api/reviews', [1, 2]);
    assert.equal(arr.status, 400);
    assert.equal(calls.length, 0);
  });

  it('OPTIONS -> 204 з CORS-заголовками', async () => {
    const res = await fetch(base + '/api/orders', { method: 'OPTIONS' });
    assert.equal(res.status, 204);
    assert.match(res.headers.get('access-control-allow-methods'), /POST/);
  });

  it('відповіді мають Content-Type JSON і CORS', async () => {
    const res = await request('GET', '/health');
    assert.match(res.headers.get('content-type'), /application\/json/);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
  });
});
