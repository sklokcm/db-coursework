const { prisma } = require('../db/prisma');

// Бібліотека користувача: спочатку ігри з найбільшим часом гри
async function getUserLibrary(userId, { limit = 10, offset = 0 } = {}) {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Невірний ID користувача');
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error('limit має бути від 1 до 100');
  }
  if (!Number.isInteger(offset) || offset < 0) {
    throw new Error('offset не може бути від’ємним');
  }

  const user = await prisma.user.findFirst({ where: { user_id: userId, deleted_at: null } });
  if (!user) {
    throw new Error('Користувача не знайдено або акаунт видалено');
  }

  const where = { user_id: userId };

  const items = await prisma.userLibrary.findMany({
    where,
    orderBy: [{ playtime_hours: 'desc' }, { app_id: 'asc' }],
    skip: offset,
    take: limit,
    select: {
      app_id: true,
      playtime_hours: true,
      added_date: true,
      app: { select: { title: true, app_type: true, price: true } },
    },
  });
  const total = await prisma.userLibrary.count({ where });

  return { items, total, limit, offset };
}

module.exports = { getUserLibrary };
