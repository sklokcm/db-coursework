const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { getMonthlyRevenueByCategory } = require('../../src/repositories/monthly_revenue_repository');

// Дані тесту лежать в 2020 році, щоб не змішуватись з seed-даними
const FROM = new Date('2020-01-01T00:00:00Z');
const TO = new Date('2020-04-01T00:00:00Z');

describe('Аналітичний запит: дохід по категоріях за місяцями', () => {
  let user;
  let publisher;
  let catA;
  let catB;
  let appIds = [];

  before(async () => {
    const stamp = Date.now();
    user = await prisma.user.create({
      data: {
        username: 'revenue_user',
        email: `revenue_${stamp}@test.com`,
        password_hash: 'secret123',
      },
    });
    publisher = await prisma.publisher.create({
      data: { publisher_name: `RevenuePub_${stamp}`, support_email: 'rev@pub.com' },
    });
    catA = await prisma.category.create({ data: { category_name: `RevCatA_${stamp}` } });
    catB = await prisma.category.create({ data: { category_name: `RevCatB_${stamp}` } });

    const makeApp = (title) =>
      prisma.app.create({
        data: {
          publisher_id: publisher.publisher_id,
          title: `${title}_${stamp}`,
          app_type: 'game',
          price: '50.00',
          release_date: new Date('2019-01-01'),
        },
      });
    const appA = await makeApp('RevA');
    const appB = await makeApp('RevB');
    const appC = await makeApp('RevC');
    appIds = [appA.app_id, appB.app_id, appC.app_id];

    // A і B в категорії A, C в категорії B
    await prisma.appCategory.createMany({
      data: [
        { category_id: catA.category_id, app_id: appA.app_id },
        { category_id: catA.category_id, app_id: appB.app_id },
        { category_id: catB.category_id, app_id: appC.app_id },
      ],
    });

    const makeOrder = (date, status, items) =>
      prisma.order.create({
        data: {
          user_id: user.user_id,
          receiver_id: user.user_id,
          order_date: new Date(date),
          total_amount: items.reduce((s, i) => s + i.price, 0).toFixed(2),
          payment_method: 'credit_card',
          status,
          order_items: {
            create: items.map((i) => ({ app_id: i.app_id, price_at_purchase: i.price.toFixed(2) })),
          },
        },
      });

    // лютий: замовлення з A (40) + B (20), окреме замовлення з C (50)
    await makeOrder('2020-02-10T10:00:00Z', 'completed', [
      { app_id: appA.app_id, price: 40 },
      { app_id: appB.app_id, price: 20 },
    ]);
    await makeOrder('2020-02-20T10:00:00Z', 'completed', [{ app_id: appC.app_id, price: 50 }]);
    // березень: одне оплачене (A, 30) і одне скасоване (B, 10), скасоване не рахується
    await makeOrder('2020-03-05T10:00:00Z', 'completed', [{ app_id: appA.app_id, price: 30 }]);
    await makeOrder('2020-03-06T10:00:00Z', 'canceled', [{ app_id: appB.app_id, price: 10 }]);
  });

  after(async () => {
    await prisma.order.deleteMany({ where: { user_id: user.user_id } });
    await prisma.appCategory.deleteMany({
      where: { category_id: { in: [catA.category_id, catB.category_id] } },
    });
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.category.deleteMany({
      where: { category_id: { in: [catA.category_id, catB.category_id] } },
    });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.user.delete({ where: { user_id: user.user_id } });
    await prisma.$disconnect();
  });

  it('рахує дохід і кількість замовлень по місяцях, скасовані ігноруються', async () => {
    const rows = await getMonthlyRevenueByCategory({ from: FROM, to: TO });

    assert.deepEqual(rows, [
      { category: catA.category_name, month: '2020-03', order_count: 1, total_revenue: 30 },
      { category: catA.category_name, month: '2020-02', order_count: 1, total_revenue: 60 },
      { category: catB.category_name, month: '2020-02', order_count: 1, total_revenue: 50 },
    ]);
  });

  it('HAVING відсікає місяці з доходом не більше minRevenue', async () => {
    const rows = await getMonthlyRevenueByCategory({ from: FROM, to: TO, minRevenue: 55 });

    assert.deepEqual(rows, [
      { category: catA.category_name, month: '2020-02', order_count: 1, total_revenue: 60 },
    ]);
  });

  it('період обмежує вибірку (to не включається)', async () => {
    const rows = await getMonthlyRevenueByCategory({
      from: new Date('2020-03-01T00:00:00Z'),
      to: new Date('2020-04-01T00:00:00Z'),
    });

    assert.deepEqual(rows.map((r) => r.month), ['2020-03']);
  });

  it('для періоду без замовлень повертає порожній масив', async () => {
    const rows = await getMonthlyRevenueByCategory({
      from: new Date('2019-01-01T00:00:00Z'),
      to: new Date('2019-02-01T00:00:00Z'),
    });

    assert.deepEqual(rows, []);
  });

  it('кидає помилку при некоректних параметрах', async () => {
    await assert.rejects(() => getMonthlyRevenueByCategory({ from: TO, to: FROM }), /раніше за to/);
    await assert.rejects(() => getMonthlyRevenueByCategory({ from: 'x', to: TO }), /коректними датами/);
    await assert.rejects(
      () => getMonthlyRevenueByCategory({ from: FROM, to: TO, minRevenue: -1 }),
      /minRevenue/
    );
  });
});
