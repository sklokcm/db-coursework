const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { createPurchase } = require('../../src/services/purchase_service');

describe('Сценарій 1: Оформлення замовлення', () => {
  let user;
  let publisher;
  let game1;
  let game2;

  before(async () => {
    user = await prisma.user.create({
      data: {
        username: 'test_gamer',
        email: `gamer_${Date.now()}@test.com`,
        password_hash: 'secret123',
        wallet_balance: '50.00',
      },
    });

    publisher = await prisma.publisher.create({
      data: {
        publisher_name: `Pub_${Date.now()}`,
        support_email: 'sup@pub.com',
      },
    });

    game1 = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `Cheap Game ${Date.now()}`,
        app_type: 'game',
        price: '20.00',
        release_date: new Date('2025-01-01'),
      },
    });

    game2 = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `Expensive Game ${Date.now()}`,
        app_type: 'game',
        price: '100.00', 
        release_date: new Date('2025-01-01'),
      },
    });

    await prisma.wishlist.create({
      data: { user_id: user.user_id, app_id: game1.app_id },
    });
  });//Створення тимчасового користувача та ігор(2 гру користувач не може собі дозволити), додавання першої гри в вішлист 

  after(async () => {
    await prisma.order.deleteMany({ where: { user_id: user.user_id } });
    await prisma.userLibrary.deleteMany({ where: { user_id: user.user_id } });
    await prisma.wishlist.deleteMany({ where: { user_id: user.user_id } });
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.user.delete({ where: { user_id: user.user_id } });
    await prisma.$disconnect();
  });

  it('успішно купує гру: списує 20$, додає в бібліотеку та прибирає з wishlist', async () => {
    const order = await createPurchase({
      buyerId: user.user_id,
      appIds: [game1.app_id],
      paymentMethod: 'digital_wallet',
    });

    assert.equal(Number(order.total_amount), 20);//перевірка суми чека 

    const freshUser = await prisma.user.findUnique({ where: { user_id: user.user_id } });
    assert.equal(Number(freshUser.wallet_balance), 30);//перевірка, що на балансі лишилося 30

    const inLibrary = await prisma.userLibrary.findUnique({
      where: { user_id_app_id: { user_id: user.user_id, app_id: game1.app_id } },
    });
    assert.ok(inLibrary);// перевірка, що гра в біблоітеці

    const inWishlist = await prisma.wishlist.findUnique({
      where: { user_id_app_id: { user_id: user.user_id, app_id: game1.app_id } },
    });
    assert.equal(inWishlist, null);//перевірка, що гра прибралася з вішлиста
  });

  it('робить ROLLBACK, якщо не вистачає грошей на гаманці', async () => {
    const ordersBefore = await prisma.order.count({ where: { user_id: user.user_id } });

    await assert.rejects(
      () =>
        createPurchase({
          buyerId: user.user_id,
          appIds: [game2.app_id],
          paymentMethod: 'digital_wallet',
        }),
      /Недостатньо коштів/
    );//спроба купити гру за 100 доларів, маючи тільки 30

    const ordersAfter = await prisma.order.count({ where: { user_id: user.user_id } });
    const freshUser = await prisma.user.findUnique({ where: { user_id: user.user_id } });
    assert.equal(ordersAfter, ordersBefore);
    assert.equal(Number(freshUser.wallet_balance), 30);
    //нове замовлення не створилося, а баланс так і лишився 30
  });
});