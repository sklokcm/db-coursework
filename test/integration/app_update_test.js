const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { updateAppWithOptimisticLock } = require('../../src/services/app_update_service');

describe('Сценарій 2: Оптимістичне блокування (Optimistic Lock)', () => {
  let publisher;
  let game;

  before(async () => {
    publisher = await prisma.publisher.create({
      data: {
        publisher_name: `LockPub_${Date.now()}`,
        support_email: 'lock@pub.com',
      },
    });

    game = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `Lock Game ${Date.now()}`,
        app_type: 'game',
        price: '40.00',
        release_date: new Date('2025-01-01'),
      },
    });
  });

  after(async () => {
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.$disconnect();
  });

  it('успішно оновлює гру при актуальній версії (1 -> 2) та блокує застарілу версію', async () => {
    const freshGame = await updateAppWithOptimisticLock(game.app_id, 1, {
      price: '29.99',
    });// Оновлення гри з version 1

    assert.equal(freshGame.version, 2);
    assert.equal(Number(freshGame.price), 29.99);

    await assert.rejects(
      () =>
        updateAppWithOptimisticLock(game.app_id, 1, {
          price: '15.00',
        }),
      /Конфлікт версій/
    );//спроба оновити ту саму гру з версією 1 

    const gameInDb = await prisma.app.findUnique({ where: { app_id: game.app_id } });
    assert.equal(Number(gameInDb.price), 29.99);
    assert.equal(gameInDb.version, 2);
  });
});