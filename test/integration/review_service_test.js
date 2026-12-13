const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { createReview } = require('../../src/services/review_service');

describe('Сценарій: Створення відгуку', () => {
  let publisher;
  let owner;
  let newbie;
  let stranger;
  let deletedUser;
  let game;
  let otherGame;

  before(async () => {
    const stamp = Date.now();
    const makeUser = (name, extra = {}) =>
      prisma.user.create({
        data: {
          username: name,
          email: `${name}_${stamp}@test.com`,
          password_hash: 'secret123',
          ...extra,
        },
      });

    owner = await makeUser('rev_owner');
    newbie = await makeUser('rev_newbie');
    stranger = await makeUser('rev_stranger');
    deletedUser = await makeUser('rev_deleted', { deleted_at: new Date() });

    publisher = await prisma.publisher.create({
      data: { publisher_name: `RevPub_${stamp}`, support_email: 'rev@pub.com' },
    });
    const makeApp = (title) =>
      prisma.app.create({
        data: {
          publisher_id: publisher.publisher_id,
          title: `${title}_${stamp}`,
          app_type: 'game',
          price: '10.00',
          release_date: new Date('2024-01-01'),
        },
      });
    game = await makeApp('ReviewGame');
    otherGame = await makeApp('OtherGame');

    await prisma.userLibrary.createMany({
      data: [
        { user_id: owner.user_id, app_id: game.app_id, playtime_hours: 15 },
        { user_id: newbie.user_id, app_id: game.app_id, playtime_hours: 1 },
        { user_id: deletedUser.user_id, app_id: game.app_id, playtime_hours: 10 },
      ],
    });
  });

  after(async () => {
    const userIds = [owner, newbie, stranger, deletedUser].map((u) => u.user_id);
    await prisma.review.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.userLibrary.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.user.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it('створює відгук і бере playtime_at_review з бібліотеки', async () => {
    const review = await createReview({
      userId: owner.user_id,
      appId: game.app_id,
      isRecommended: true,
      content: 'Дуже сподобалась',
    });

    assert.equal(review.playtime_at_review, 15);
    assert.equal(review.is_recommended, true);

    const inDb = await prisma.review.findUnique({ where: { review_id: review.review_id } });
    assert.equal(inDb.content, 'Дуже сподобалась');
  });

  it('не дає залишити другий відгук на ту саму гру', async () => {
    await assert.rejects(
      () => createReview({ userId: owner.user_id, appId: game.app_id, isRecommended: false }),
      /вже залишили відгук/
    );

    const count = await prisma.review.count({
      where: { user_id: owner.user_id, app_id: game.app_id },
    });
    assert.equal(count, 1);
  });

  it('не дає залишити відгук, якщо награно менше 2 годин', async () => {
    await assert.rejects(
      () => createReview({ userId: newbie.user_id, appId: game.app_id, isRecommended: true }),
      /мінімум 2 год/
    );
    assert.equal(await prisma.review.count({ where: { user_id: newbie.user_id } }), 0);
  });

  it('не дає залишити відгук на гру, якої немає в бібліотеці', async () => {
    await assert.rejects(
      () => createReview({ userId: stranger.user_id, appId: otherGame.app_id, isRecommended: true }),
      /з вашої бібліотеки/
    );
  });

  it('не дає залишити відгук видаленому користувачу', async () => {
    await assert.rejects(
      () => createReview({ userId: deletedUser.user_id, appId: game.app_id, isRecommended: true }),
      /акаунт видалено/
    );
  });

  it('кидає помилку, якщо гри не існує', async () => {
    await assert.rejects(
      () => createReview({ userId: owner.user_id, appId: 999999999, isRecommended: true }),
      /Гру не знайдено/
    );
  });

  it('при двох одночасних запитах створюється тільки один відгук', async () => {
    const racer = await prisma.user.create({
      data: {
        username: 'rev_racer',
        email: `rev_racer_${Date.now()}@test.com`,
        password_hash: 'secret123',
      },
    });
    try {
      await prisma.userLibrary.create({
        data: { user_id: racer.user_id, app_id: otherGame.app_id, playtime_hours: 8 },
      });
      const input = { userId: racer.user_id, appId: otherGame.app_id, isRecommended: true };

      const results = await Promise.allSettled([createReview(input), createReview(input)]);

      assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
      assert.equal(await prisma.review.count({ where: { user_id: racer.user_id } }), 1);
    } finally {
      await prisma.review.deleteMany({ where: { user_id: racer.user_id } });
      await prisma.userLibrary.deleteMany({ where: { user_id: racer.user_id } });
      await prisma.user.delete({ where: { user_id: racer.user_id } });
    }
  });
});
