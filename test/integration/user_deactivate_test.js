const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { deactivateUser } = require('../../src/services/user_deactivate_service');

describe('Сценарій: Деактивація користувача (Soft Delete)', () => {
  let publisher;
  let game;
  const userIds = [];

  const makeUser = async (name) => {
    const user = await prisma.user.create({
      data: {
        username: name,
        email: `${name}_${Date.now()}@test.com`,
        password_hash: 'secret123',
      },
    });
    userIds.push(user.user_id);
    return user;
  };

  before(async () => {
    publisher = await prisma.publisher.create({
      data: { publisher_name: `DeactPub_${Date.now()}`, support_email: 'deact@pub.com' },
    });
    game = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `DeactGame_${Date.now()}`,
        app_type: 'game',
        price: '10.00',
        release_date: new Date('2024-01-01'),
      },
    });
  });

  after(async () => {
    await prisma.order.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.userLibrary.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.wishlist.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.user.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it('ставить deleted_at, очищає wishlist, але лишає замовлення і бібліотеку', async () => {
    const user = await makeUser('deact_ok');
    await prisma.wishlist.create({ data: { user_id: user.user_id, app_id: game.app_id } });
    await prisma.userLibrary.create({ data: { user_id: user.user_id, app_id: game.app_id } });
    await prisma.order.create({
      data: {
        user_id: user.user_id,
        receiver_id: user.user_id,
        total_amount: '10.00',
        payment_method: 'paypal',
        status: 'completed',
        order_items: { create: [{ app_id: game.app_id, price_at_purchase: '10.00' }] },
      },
    });

    const result = await deactivateUser(user.user_id);
    assert.equal(result.deactivated, true);
    assert.equal(result.wishlistCleared, 1);

    const inDb = await prisma.user.findUnique({ where: { user_id: user.user_id } });
    assert.ok(inDb, 'рядок користувача має лишитись в таблиці');
    assert.ok(inDb.deleted_at instanceof Date);

    assert.equal(await prisma.wishlist.count({ where: { user_id: user.user_id } }), 0);
    assert.equal(await prisma.order.count({ where: { user_id: user.user_id } }), 1);
    assert.equal(await prisma.userLibrary.count({ where: { user_id: user.user_id } }), 1);
  });

  it('не дає деактивувати акаунт двічі', async () => {
    const user = await makeUser('deact_twice');
    await deactivateUser(user.user_id);

    await assert.rejects(() => deactivateUser(user.user_id), /уже деактивовано/);
  });

  it('забороняє деактивацію, якщо є замовлення в обробці (нічого не змінюється)', async () => {
    const user = await makeUser('deact_pending');
    await prisma.wishlist.create({ data: { user_id: user.user_id, app_id: game.app_id } });
    await prisma.order.create({
      data: {
        user_id: user.user_id,
        receiver_id: user.user_id,
        total_amount: '10.00',
        payment_method: 'paypal',
        status: 'pending',
        order_items: { create: [{ app_id: game.app_id, price_at_purchase: '10.00' }] },
      },
    });

    await assert.rejects(() => deactivateUser(user.user_id), /в обробці/);

    const inDb = await prisma.user.findUnique({ where: { user_id: user.user_id } });
    assert.equal(inDb.deleted_at, null);
    assert.equal(await prisma.wishlist.count({ where: { user_id: user.user_id } }), 1);
  });

  it('кидає помилку, якщо користувача не існує або id невірний', async () => {
    await assert.rejects(() => deactivateUser(999999999), /не знайдено/);
    await assert.rejects(() => deactivateUser(-5), /Невірний ID/);
  });
});
