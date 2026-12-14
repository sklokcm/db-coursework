const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { refundOrder } = require('../../src/services/order_refund_service');

describe('Сценарій: Повернення замовлення (песимістичне блокування)', () => {
  let publisher;
  let game;
  const userIds = [];

  const makeUser = async (name, balance = '50.00') => {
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

  // оплачене замовлення на game + запис у бібліотеці
  const makePaidOrder = async (user, { paymentMethod = 'digital_wallet', playtime = 1 } = {}) => {
    const order = await prisma.order.create({
      data: {
        user_id: user.user_id,
        receiver_id: user.user_id,
        total_amount: '20.00',
        payment_method: paymentMethod,
        status: 'completed',
        order_items: { create: [{ app_id: game.app_id, price_at_purchase: '20.00' }] },
      },
    });
    await prisma.userLibrary.create({
      data: { user_id: user.user_id, app_id: game.app_id, playtime_hours: playtime },
    });
    return order;
  };

  const balanceOf = async (user) =>
    Number((await prisma.user.findUnique({ where: { user_id: user.user_id } })).wallet_balance);

  before(async () => {
    publisher = await prisma.publisher.create({
      data: { publisher_name: `RefundPub_${Date.now()}`, support_email: 'refund@pub.com' },
    });
    game = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `RefundGame_${Date.now()}`,
        app_type: 'game',
        price: '20.00',
        release_date: new Date('2024-01-01'),
      },
    });
  });

  after(async () => {
    await prisma.order.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.userLibrary.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.user.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it('скасовує замовлення, повертає гроші на гаманець і забирає гру з бібліотеки', async () => {
    const user = await makeUser('refund_wallet', '50.00');
    const order = await makePaidOrder(user);

    const result = await refundOrder({ orderId: order.order_id, userId: user.user_id });

    assert.equal(result.status, 'canceled');
    assert.equal(result.refundedAmount, 20);
    assert.equal(result.removedGames, 1);
    assert.equal(await balanceOf(user), 70);
    assert.equal(await prisma.userLibrary.count({ where: { user_id: user.user_id } }), 0);

    const inDb = await prisma.order.findUnique({ where: { order_id: order.order_id } });
    assert.equal(inDb.status, 'canceled');
  });

  it('при оплаті карткою баланс гаманця не змінюється', async () => {
    const user = await makeUser('refund_card', '50.00');
    const order = await makePaidOrder(user, { paymentMethod: 'credit_card' });

    const result = await refundOrder({ orderId: order.order_id, userId: user.user_id });

    assert.equal(result.refundedAmount, 0);
    assert.equal(await balanceOf(user), 50);
  });

  it('не дає повернути замовлення двічі', async () => {
    const user = await makeUser('refund_twice');
    const order = await makePaidOrder(user);
    await refundOrder({ orderId: order.order_id, userId: user.user_id });

    await assert.rejects(
      () => refundOrder({ orderId: order.order_id, userId: user.user_id }),
      /тільки оплачене/
    );
    assert.equal(await balanceOf(user), 70);
  });

  it('не дає повернути чуже замовлення', async () => {
    const owner = await makeUser('refund_owner');
    const stranger = await makeUser('refund_stranger');
    const order = await makePaidOrder(owner);

    await assert.rejects(
      () => refundOrder({ orderId: order.order_id, userId: stranger.user_id }),
      /власне замовлення/
    );
    const inDb = await prisma.order.findUnique({ where: { order_id: order.order_id } });
    assert.equal(inDb.status, 'completed');
  });

  it('забороняє повернення, якщо награно понад 2 години (нічого не змінюється)', async () => {
    const user = await makeUser('refund_played', '50.00');
    const order = await makePaidOrder(user, { playtime: 10 });

    await assert.rejects(
      () => refundOrder({ orderId: order.order_id, userId: user.user_id }),
      /понад 2 год/
    );
    assert.equal(await balanceOf(user), 50);
    assert.equal(await prisma.userLibrary.count({ where: { user_id: user.user_id } }), 1);
  });

  it('кидає помилку, якщо замовлення не існує або id невірний', async () => {
    const user = await makeUser('refund_missing');
    await assert.rejects(() => refundOrder({ orderId: 999999999, userId: user.user_id }), /не знайдено/);
    await assert.rejects(() => refundOrder({ orderId: 'x', userId: user.user_id }), /Невірний ID/);
  });

  it('при двох одночасних поверненнях гроші повертаються один раз', async () => {
    const user = await makeUser('refund_race', '50.00');
    const order = await makePaidOrder(user);
    const input = { orderId: order.order_id, userId: user.user_id };

    const results = await Promise.allSettled([refundOrder(input), refundOrder(input)]);

    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(await balanceOf(user), 70);
  });
});
