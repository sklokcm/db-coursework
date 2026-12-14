const { prisma } = require('../db/prisma');

// М'яке видалення: рядок користувача лишається (замовлення і відгуки потрібні для історії),
// просто ставимо deleted_at. Список бажаного очищаємо.
async function deactivateUser(userId) {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Невірний ID користувача');
  }

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { user_id: userId } });
    if (!user) {
      throw new Error('Користувача не знайдено');
    }
    if (user.deleted_at !== null) {
      throw new Error('Акаунт уже деактивовано');
    }

    const pendingOrders = await tx.order.count({
      where: { user_id: userId, status: 'pending' },
    });
    if (pendingOrders > 0) {
      throw new Error('Є замовлення в обробці, акаунт зараз не можна деактивувати');
    }// щоб не залишити неоплачені замовлення без власника

    const updated = await tx.user.updateMany({
      where: { user_id: userId, deleted_at: null },
      data: { deleted_at: new Date() },
    });
    if (updated.count === 0) {
      throw new Error('Акаунт уже деактивовано');
    }// якщо хтось деактивував його між перевіркою і оновленням

    const wishlist = await tx.wishlist.deleteMany({ where: { user_id: userId } });

    return {
      userId,
      deactivated: true,
      wishlistCleared: wishlist.count,
    };
  });
}

module.exports = { deactivateUser };
