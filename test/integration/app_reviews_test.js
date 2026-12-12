const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { getAppReviews } = require('../../src/repositories/app_reviews_repository');

describe('Сценарій 4.2: Відгуки до гри', () => {
  let user;
  let publisher;
  let game;

  before(async () => {
    user = await prisma.user.create({
      data: {
        username: 'reviews_tester',
        email: `reviews_${Date.now()}@test.com`,
        password_hash: 'hash123',
      },
    });

    publisher = await prisma.publisher.create({
      data: {
        publisher_name: `ReviewsPub_${Date.now()}`,
        support_email: 'reviews@pub.com',
      },
    });

    game = await prisma.app.create({
      data: {
        publisher_id: publisher.publisher_id,
        title: `Reviews Game ${Date.now()}`,
        app_type: 'game',
        price: '30.00',
        release_date: new Date('2025-01-01'),
      },
    });

    await prisma.review.create({
      data: {
        user_id: user.user_id,
        app_id: game.app_id,
        is_recommended: true,
        playtime_at_review: 15,
        content: 'Відмінна гра!',
      },
    });
  });

  after(async () => {
    await prisma.review.deleteMany({ where: { user_id: user.user_id } });
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.user.delete({ where: { user_id: user.user_id } });
    await prisma.$disconnect();
  });

  it('повертає відгуки до гри з даними автора', async () => {
    const res = await getAppReviews(game.app_id, { isRecommended: true, limit: 5, offset: 0 });

    assert.equal(res.total, 1);
    assert.equal(res.items[0].user.username, 'reviews_tester');
    assert.equal(res.items[0].playtime_at_review, 15);
  });
});