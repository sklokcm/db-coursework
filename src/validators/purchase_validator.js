const ALLOWED_METHODS = [
  'credit_card',
  'google_pay',
  'apple_pay',
  'paypal',
  'digital_wallet',
];

function validatePurchaseData({ buyerId, receiverId, appIds, paymentMethod }) {
  if (!Number.isInteger(buyerId) || buyerId <= 0) {
    throw new Error('Невірний ID покупця');
  } //перевірка існування користувача 

  const finalReceiverId = receiverId || buyerId;//задання покупця(подарунок комусь або покупка собі)

  if (!Array.isArray(appIds) || appIds.length === 0) {
    throw new Error('Кошик порожній');
  }//перевірка чи кошик не порожній 

  const uniqueIds = new Set(appIds);
  if (uniqueIds.size !== appIds.length) {
    throw new Error('У кошику є однакові ігри');
  }// перевірка чи не була одна й та сама ж гра додана в один час

  if (!ALLOWED_METHODS.includes(paymentMethod)) {
    throw new Error('Невідомий спосіб оплати');
  }

  return {
    buyerId,
    receiverId: finalReceiverId,
    appIds,
    paymentMethod,
  };
}

module.exports = { validatePurchaseData };