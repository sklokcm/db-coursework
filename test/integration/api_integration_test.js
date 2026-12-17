const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { createServer } = require('../../src/api/server');

describe('HTTP API: наскрізний сценарій з БД', () => {
  let server;
  let base;
  let publisher;
  let category;
  let game;
  let buyer;
  let refunder;
  const userIds = [];

  const request = async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null };
  };

  const makeUser = async (name, balance) => {
    const user = await prisma.user.create({
      data: {
        username: name,
        email: `${name}_${Date.now()}@test.com`,
        password_hash: 'secret123',
        wallet_balance: balance,
      },
    });
    userIds.push(user.user_id);
    return user;
  };

  before(async () => {
    const stamp = Date.now();
    publisher = await prisma.publisher.create({
      data: { publisher_name: `ApiPub_${stamp}`, support_email: 'api@pub.com' },
    });
    category = await prisma.category.create({ data: { category_name: `ApiCat_${stamp}` } });
    game = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `ApiGame_${stamp}`,
        app_type: 'game',
        price: '20.00',
        release_date: new Date('2024-01-01'),
      },
    });
    await prisma.appCategory.create({ data: { app_id: game.app_id, category_id: category.category_id } });

    buyer = await makeUser('api_buyer', '50.00');
    refunder = await makeUser('api_refunder', '50.00');

    server = createServer({ logger: { log() {}, error() {} } });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await prisma.review.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.userLibrary.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.order.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.appCategory.deleteMany({ where: { category_id: category.category_id } });
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.category.delete({ where: { category_id: category.category_id } });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.user.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it('каталог показує гру категорії', async () => {
    const res = await request('GET', `/api/apps?categoryId=${category.category_id}`);
    assert.equal(res.status, 200);
    assert.equal(res.json.total, 1);
    assert.equal(res.json.items[0].app_id, game.app_id);
  });

  it('покупка: 201, потім повторна покупка -> 409', async () => {
    const order = await request('POST', '/api/orders', {
      buyerId: buyer.user_id, appIds: [game.app_id], paymentMethod: 'digital_wallet',
    });
    assert.equal(order.status, 201);
    assert.equal(Number(order.json.total_amount), 20);

    const again = await request('POST', '/api/orders', {
      buyerId: buyer.user_id, appIds: [game.app_id], paymentMethod: 'digital_wallet',
    });
    assert.equal(again.status, 409);
  });

  it('покупка без коштів -> 422, неіснуючий користувач -> 404, порожній кошик -> 400', async () => {
    const poor = await makeUser('api_poor', '1.00');
    const noMoney = await request('POST', '/api/orders', {
      buyerId: poor.user_id, appIds: [game.app_id], paymentMethod: 'digital_wallet',
    });
    assert.equal(noMoney.status, 422);

    const ghost = await request('POST', '/api/orders', {
      buyerId: 999999999, appIds: [game.app_id], paymentMethod: 'paypal',
    });
    assert.equal(ghost.status, 404);

    const empty = await request('POST', '/api/orders', {
      buyerId: buyer.user_id, appIds: [], paymentMethod: 'paypal',
    });
    assert.equal(empty.status, 400);
  });

  it('бібліотека і замовлення користувача', async () => {
    const lib = await request('GET', `/api/users/${buyer.user_id}/library`);
    assert.equal(lib.status, 200);
    assert.equal(lib.json.total, 1);

    const orders = await request('GET', `/api/users/${buyer.user_id}/orders?status=completed`);
    assert.equal(orders.status, 200);
    assert.equal(orders.json.total, 1);
  });

  it('відгук: мало годин -> 422, після 5 годин -> 201, дубль -> 409; список відгуків', async () => {
    const body = { userId: buyer.user_id, appId: game.app_id, isRecommended: true, content: 'Ок' };

    const early = await request('POST', '/api/reviews', body);
    assert.equal(early.status, 422);

    await prisma.userLibrary.update({
      where: { user_id_app_id: { user_id: buyer.user_id, app_id: game.app_id } },
      data: { playtime_hours: 5 },
    });

    const created = await request('POST', '/api/reviews', body);
    assert.equal(created.status, 201);
    assert.equal(created.json.playtime_at_review, 5);

    const dup = await request('POST', '/api/reviews', body);
    assert.equal(dup.status, 409);

    const list = await request('GET', `/api/apps/${game.app_id}/reviews`);
    assert.equal(list.status, 200);
    assert.equal(list.json.total, 1);
  });

  it('зміна гри з версією: успіх, потім стара версія -> 409', async () => {
    const ok = await request('PATCH', `/api/apps/${game.app_id}`, { expectedVersion: 1, price: '25.00' });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.version, 2);

    const stale = await request('PATCH', `/api/apps/${game.app_id}`, { expectedVersion: 1, price: '30.00' });
    assert.equal(stale.status, 409);
  });

  it('повернення замовлення: гроші повертаються, повторне повернення -> 422', async () => {
    const other = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `ApiRefundGame_${Date.now()}`,
        app_type: 'game',
        price: '10.00',
        release_date: new Date('2024-01-01'),
      },
    });
    const order = await request('POST', '/api/orders', {
      buyerId: refunder.user_id, appIds: [other.app_id], paymentMethod: 'digital_wallet',
    });
    assert.equal(order.status, 201);

    const refund = await request('POST', `/api/orders/${order.json.order_id}/refund`, { userId: refunder.user_id });
    assert.equal(refund.status, 200);
    assert.equal(refund.json.status, 'canceled');

    const wallet = await prisma.user.findUnique({ where: { user_id: refunder.user_id } });
    assert.equal(Number(wallet.wallet_balance), 50);

    const again = await request('POST', `/api/orders/${order.json.order_id}/refund`, { userId: refunder.user_id });
    assert.equal(again.status, 422);
  });

  it('видалення: оплачене замовлення не видаляється -> 422', async () => {
    const order = await prisma.order.findFirst({ where: { user_id: buyer.user_id, status: 'completed' } });
    const res = await request('DELETE', `/api/orders/${order.order_id}`);
    assert.equal(res.status, 422);
  });

  it('деактивація користувача: 200, повторно -> 409, бібліотека стає недоступною -> 404', async () => {
    const first = await request('DELETE', `/api/users/${buyer.user_id}`);
    assert.equal(first.status, 200);

    const second = await request('DELETE', `/api/users/${buyer.user_id}`);
    assert.equal(second.status, 409);

    const lib = await request('GET', `/api/users/${buyer.user_id}/library`);
    assert.equal(lib.status, 404);
  });

  it('звіти повертають 200', async () => {
    const top = await request('GET', '/api/reports/top-games');
    assert.equal(top.status, 200);
    assert.ok(Array.isArray(top.json.items));

    const revenue = await request('GET', '/api/reports/monthly-revenue?from=2020-01-01&to=2020-04-01');
    assert.equal(revenue.status, 200);
    assert.deepEqual(revenue.json, { items: [] });
  });
});
