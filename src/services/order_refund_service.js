const { prisma } = require('../db/prisma');

const MAX_PLAYTIME_FOR_REFUND = 2; // годин

// Повернення оплаченого замовлення з песимістичним блокуванням (SELECT ... FOR UPDATE):
// якщо два запити повернення прийдуть одночасно, другий почекає і побачить уже canceled.
async function refundOrder({ orderId, userId }) {
  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw new Error('Невірний ID замовлення');
  }
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Невірний ID користувача');
  }

  return prisma.$transaction(async (tx) => {
    // блокуємо рядок замовлення до кінця транзакції
    const locked = await tx.$queryRaw`
      SELECT order_id FROM orders WHERE order_id = ${orderId} FOR UPDATE;
    `;
    if (locked.length === 0) {
      throw new Error('Замовлення не знайдено');
    }

    // читаємо вже після блокування, щоб бачити актуальний статус
    const order = await tx.order.findUnique({
      where: { order_id: orderId },
      include: { order_items: true },
    });

    if (order.user_id !== userId) {
      throw new Error('Можна повернути тільки власне замовлення');
    }
    if (order.status !== 'completed') {
      throw new Error('Повернути можна тільки оплачене замовлення');
    }

    const appIds = order.order_items.map((item) => item.app_id);

    const playedTooMuch = await tx.userLibrary.findFirst({
      where: {
        user_id: order.receiver_id,
        app_id: { in: appIds },
        playtime_hours: { gt: MAX_PLAYTIME_FOR_REFUND },
      },
    });
    if (playedTooMuch) {
      throw new Error(`Повернення неможливе: в одній з ігор награно понад ${MAX_PLAYTIME_FOR_REFUND} год`);
    }

    await tx.order.update({
      where: { order_id: orderId },
      data: { status: 'canceled' },
    });

    // гроші повертаємо на гаманець тільки якщо платили з нього
    let refundedAmount = 0;
    if (order.payment_method === 'digital_wallet') {
      await tx.user.update({
        where: { user_id: order.user_id },
        data: { wallet_balance: { increment: order.total_amount } },
      });
      refundedAmount = Number(order.total_amount);
    }

    // ігри зникають з бібліотеки отримувача
    const removed = await tx.userLibrary.deleteMany({
      where: { user_id: order.receiver_id, app_id: { in: appIds } },
    });

    return {
      orderId,
      status: 'canceled',
      refundedAmount,
      removedGames: removed.count,
    };
  });
}

module.exports = { refundOrder };
