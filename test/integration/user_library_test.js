const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { getUserLibrary } = require('../../src/repositories/user_library_repository');

describe('Простий select 2: бібліотека користувача', () => {
  let user;
  let otherUser;
  let deletedUser;
  let publisher;
  let shortGame;
  let longGame;
  let thirdGame;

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

    user = await makeUser('lib_user');
    otherUser = await makeUser('lib_other');
    deletedUser = await makeUser('lib_deleted', { deleted_at: new Date() });

    publisher = await prisma.publisher.create({
      data: { publisher_name: `LibPub_${stamp}`, support_email: 'lib@pub.com' },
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
    shortGame = await makeApp('Short');
    longGame = await makeApp('Long');
    thirdGame = await makeApp('Third');

    await prisma.userLibrary.createMany({
      data: [
        { user_id: user.user_id, app_id: shortGame.app_id, playtime_hours: 5 },
        { user_id: user.user_id, app_id: longGame.app_id, playtime_hours: 100 },
        { user_id: user.user_id, app_id: thirdGame.app_id, playtime_hours: 20 },
      ],
    });
  });

  after(async () => {
    const userIds = [user, otherUser, deletedUser].map((u) => u.user_id);
    await prisma.userLibrary.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.user.deleteMany({ where: { user_id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it('повертає ігри з даними гри, спочатку з найбільшим часом гри', async () => {
    const res = await getUserLibrary(user.user_id);

    assert.deepEqual(
      res.items.map((i) => i.app_id),
      [longGame.app_id, thirdGame.app_id, shortGame.app_id]
    );
    assert.equal(res.total, 3);
    assert.equal(res.items[0].playtime_hours, 100);
    assert.ok(res.items[0].app.title.startsWith('Long'));
  });

  it('працює пагінація', async () => {
    const res = await getUserLibrary(user.user_id, { limit: 2, offset: 2 });

    assert.deepEqual(res.items.map((i) => i.app_id), [shortGame.app_id]);
    assert.equal(res.total, 3);
  });

  it('не показує чужі ігри', async () => {
    const res = await getUserLibrary(otherUser.user_id);

    assert.equal(res.items.length, 0);
    assert.equal(res.total, 0);
  });

  it('кидає помилку для видаленого користувача', async () => {
    await assert.rejects(() => getUserLibrary(deletedUser.user_id), /не знайдено або акаунт видалено/);
  });

  it('кидає помилку для неіснуючого користувача і невірного id', async () => {
    await assert.rejects(() => getUserLibrary(999999999), /не знайдено/);
    await assert.rejects(() => getUserLibrary('abc'), /Невірний ID/);
  });
});
