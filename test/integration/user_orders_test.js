const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { getUserOrders } = require('../../src/repositories/user_orders_repository');

describe('Сценарій 4.1: Історія замовлень користувача', () => {
  let user;
  let publisher;
  let game;

  before(async () => {
    user = await prisma.user.create({
      data: {
        username: 'orders_tester',
        email: `orders_${Date.now()}@test.com`,
        password_hash: 'hash123',
      },
    });

    publisher = await prisma.publisher.create({
      data: {
        publisher_name: `OrdersPub_${Date.now()}`,
        support_email: 'orders@pub.com',
      },
    });

    game = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `Orders Game ${Date.now()}`,
        app_type: 'game',
        price: '25.00',
        release_date: new Date('2025-01-01'),
      },
    });

    await prisma.order.create({
      data: {
        user_id: user.user_id,
        receiver_id: user.user_id,
        total_amount: '25.00',
        payment_method: 'credit_card',
        status: 'completed',
        order_items: {
          create: [{ app_id: game.app_id, price_at_purchase: '25.00' }],
        },
      },
    });
  });

  after(async () => {
    await prisma.order.deleteMany({ where: { user_id: user.user_id } });
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.user.delete({ where: { user_id: user.user_id } });
    await prisma.$disconnect();
  });

  it('повертає історію замовлень користувача з даними про гру та пагінацією', async () => {
    const res = await getUserOrders(user.user_id, { status: 'completed', limit: 5, offset: 0 });

    assert.equal(res.total, 1);
    assert.equal(res.items[0].order_items[0].app.title, game.title);
  });
});