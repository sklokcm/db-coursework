const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { getTopGamesByCategory } = require('../../src/repositories/top_games_repository');

describe('Сценарій 5: Складний аналітичний запит', () => {
  let user;
  let publisher;
  let category;
  let game1;
  let game2;

  before(async () => {
    user = await prisma.user.create({
      data: {
        username: 'analytics_tester',
        email: `analytics_${Date.now()}@test.com`,
        password_hash: 'hash123',
      },
    });

    publisher = await prisma.publisher.create({
      data: {
        publisher_name: `AnalyticsPub_${Date.now()}`,
        support_email: 'analytics@pub.com',
      },
    });

    category = await prisma.category.create({
      data: {
        category_name: `ACat_${Date.now().toString().slice(-6)}`,
      },
    });

    game1 = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `Hit Game ${Date.now()}`,
        app_type: 'game',
        price: '60.00',
        release_date: new Date('2025-01-01'),
        app_categories: { create: { category_id: category.category_id } },
      },
    });

    game2 = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `Indie Game ${Date.now()}`,
        app_type: 'game',
        price: '15.00',
        release_date: new Date('2025-01-01'),
        app_categories: { create: { category_id: category.category_id } },
      },
    });

    await prisma.order.create({
      data: {
        user_id: user.user_id,
        receiver_id: user.user_id,
        total_amount: '75.00',
        payment_method: 'paypal',
        status: 'completed',
        order_items: {
          create: [
            { app_id: game1.app_id, price_at_purchase: '60.00' },
            { app_id: game2.app_id, price_at_purchase: '15.00' },
          ],
        },
      },
    });
  });

  after(async () => {
    await prisma.order.deleteMany({ where: { user_id: user.user_id } });
    await prisma.appCategory.deleteMany({ where: { category_id: category.category_id } });
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.category.delete({ where: { category_id: category.category_id } });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.user.delete({ where: { user_id: user.user_id } });
    await prisma.$disconnect();
  });

  it('ранжує ігри в категорії за сумарною виручкою через CTE та ROW_NUMBER()', async () => {
    const rows = await getTopGamesByCategory({ topN: 3 });
    const catRows = rows.filter((r) => r.category_id === category.category_id);

    assert.equal(catRows.length, 2);
    assert.equal(catRows[0].app_id, game1.app_id); // 60$ -> 1 місце
    assert.equal(catRows[0].rank_in_category, 1);
    assert.equal(catRows[1].app_id, game2.app_id); // 15$ -> 2 місце
    assert.equal(catRows[1].rank_in_category, 2);
  });
});