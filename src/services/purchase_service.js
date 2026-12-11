const { prisma } = require('../db/prisma');
const { validatePurchaseData } = require('../validators/purchase_validator');

async function createPurchase(inputData) {
  const { buyerId, receiverId, appIds, paymentMethod } = validatePurchaseData(inputData);//перевірка вхідних параметрів

  //запуск транзакції
  return prisma.$transaction(async (tx) => {
    const buyer = await tx.user.findUnique({ where: { user_id: buyerId } });
    if (!buyer || buyer.deleted_at !== null) {
      throw new Error('Покупця не знайдено або акаунт видалено');
    }//перевірка чи покупець існує і не видалений

    const receiver = await tx.user.findUnique({ where: { user_id: receiverId } });
    if (!receiver || receiver.deleted_at !== null) {
      throw new Error('Отримувача не знайдено або акаунт видалено');
    }//така ж перевірка отримувача

    const apps = await tx.app.findMany({
      where: { app_id: { in: appIds } },
    });//пошук вибраних з каталогу ігор

    if (apps.length !== appIds.length) {
      throw new Error('Деякі ігри не знайдено в базі');
    }

    const closedApp = apps.find((app) => !app.is_available);
    if (closedApp) {
      throw new Error(`Гра "${closedApp.title}" недоступна для покупки`);
    }// перевірка доступності ігор

    const alreadyOwned = await tx.userLibrary.findFirst({
      where: {
        user_id: receiverId,
        app_id: { in: appIds },
      },
    });
    if (alreadyOwned) {
      throw new Error('Отримувач уже має одну з цих ігор у бібліотеці');
    }// перевірка чи немає цих ігор у бібліотеці уже

    const totalAmount = Number(
      apps.reduce((sum, app) => sum + Number(app.price), 0).toFixed(2)
    );//підрахунок загальної суми

    if (paymentMethod === 'digital_wallet') {
      if (Number(buyer.wallet_balance) < totalAmount) {
        throw new Error('Недостатньо коштів на гаманці');
      }

      await tx.user.update({
        where: { user_id: buyerId },
        data: { wallet_balance: { decrement: totalAmount } },
      });
    }// перевірка і списування коштів, якщо спосіб оплати внутрішнім гаманцем

    const order = await tx.order.create({
      data: {
        user_id: buyerId,
        receiver_id: receiverId,
        total_amount: totalAmount,
        payment_method: paymentMethod,
        status: 'completed',
        order_items: {
          create: apps.map((app) => ({
            app_id: app.app_id,
            price_at_purchase: app.price,
          })),
        },
      },
      include: {
        order_items: true,
      },
    });//створення самого замовлення + кожного order_item

    await tx.userLibrary.createMany({
      data: appIds.map((id) => ({
        user_id: receiverId,
        app_id: id,
      })),
    });//додавання куплених ігор в бібліотеку

    await tx.wishlist.deleteMany({
      where: {
        user_id: receiverId,
        app_id: { in: appIds },
      },
    });//якщо куплені ігри були в списку бажаного, вони звідти видаляються

    return order;
  });
}

module.exports = { createPurchase };