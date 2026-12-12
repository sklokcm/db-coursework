const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { deleteUncompletedOrder } = require('../../src/services/order_delete_service');

describe('Сценарій 3: Видалення замовлення (Hard Delete)', () => {
  let user;
  let publisher;
  let game;

  before(async () => {
    user = await prisma.user.create({
      data: {
        username: 'delete_tester',
        email: `del_${Date.now()}@test.com`,
        password_hash: 'hash123',
      },
    });

    publisher = await prisma.publisher.create({
      data: {
        publisher_name: `DelPub_${Date.now()}`,
        support_email: 'del@pub.com',
      },
    });

    game = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `Del Game ${Date.now()}`,
        app_type: 'game',
        price: '15.00',
        release_date: new Date('2025-01-01'),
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

  it('успішно видаляє замовлення та його order_items', async () => {
    const pendingOrder = await prisma.order.create({
      data: {
        user_id: user.user_id,
        receiver_id: user.user_id,
        total_amount: '15.00',
        payment_method: 'paypal',
        status: 'pending',
        order_items: {
          create: [{ app_id: game.app_id, price_at_purchase: '15.00' }],
        },
      },
    });// створення замовлення з позицією 1

    const result = await deleteUncompletedOrder(pendingOrder.order_id);
    assert.equal(result.deletedOrderId, pendingOrder.order_id);
    assert.equal(result.deletedItemsCount, 1);

    const orderInDb = await prisma.order.findUnique({
      where: { order_id: pendingOrder.order_id },
    });
    const itemsInDb = await prisma.orderItem.findMany({
      where: { order_id: pendingOrder.order_id },
    });

    assert.equal(orderInDb, null);
    assert.equal(itemsInDb.length, 0);
  });

  it('забороняє видаляти оплачене (completed) замовлення', async () => {
    const completedOrder = await prisma.order.create({
      data: {
        user_id: user.user_id,
        receiver_id: user.user_id,
        total_amount: '15.00',
        payment_method: 'credit_card',
        status: 'completed',
        order_items: {
          create: [{ app_id: game.app_id, price_at_purchase: '15.00' }],
        },
      },
    });

    await assert.rejects(
      () => deleteUncompletedOrder(completedOrder.order_id),
      /Не можна видалити оплачене/
    );

    const orderInDb = await prisma.order.findUnique({
      where: { order_id: completedOrder.order_id },
    });// перевірка, що замовлення лишилось в базі
    assert.ok(orderInDb);
  });
});