const { prisma } = require('../db/prisma');

async function updateAppWithOptimisticLock(appId, expectedVersion, updates) {
  if (!Number.isInteger(appId) || appId <= 0) {
    throw new Error('Невірний ID гри');
  }

  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
    throw new Error('Невірний номер версії');
  }

  if (updates.price !== undefined && Number(updates.price) < 0) {
    throw new Error('Ціна не може бути від’ємною');
  }

  return prisma.$transaction(async (tx) => {
    const app = await tx.app.findUnique({
      where: { app_id: appId },
    });
    if (!app) {
      throw new Error('Гру не знайдено');
    }// перевірка існування гри

    const updated = await tx.app.updateMany({
      where: {
        app_id: appId,
        version: expectedVersion,
      },
      data: {
        ...(updates.price !== undefined ? { price: updates.price } : {}),
        ...(updates.is_available !== undefined ? { is_available: updates.is_available } : {}),
        version: { increment: 1 },
      },
    });//апдейт з перевіркою версії та її інкрементом

    if (updated.count === 0) {
      throw new Error('Конфлікт версій: гру вже змінив інший користувач');
    }//Якщо оновлень не було хтось вже змінив версію раніше

    return tx.app.findUnique({ where: { app_id: appId } });
  });
}

module.exports = { updateAppWithOptimisticLock };