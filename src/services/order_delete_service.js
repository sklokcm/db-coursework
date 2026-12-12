const { prisma } = require('../db/prisma');

async function deleteUncompletedOrder(orderId) {
  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw new Error('Невірний ID замовлення');
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { order_id: orderId },
      include: { order_items: true },
    });

    if (!order) {
      throw new Error('Замовлення не знайдено');
    }

    if (order.status === 'completed') {
      throw new Error('Не можна видалити оплачене замовлення');
    }// оплачені замовлення не видаляються для збереження історії

    await tx.order.delete({
      where: { order_id: orderId },
    });

    return {
      deletedOrderId: orderId,
      deletedItemsCount: order.order_items.length,
    };
  });
}

module.exports = { deleteUncompletedOrder };