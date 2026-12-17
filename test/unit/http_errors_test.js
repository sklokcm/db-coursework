const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { HttpError, toHttpError } = require('../../src/api/http_errors');

describe('toHttpError: переклад помилок у HTTP-статуси', () => {
  it('HttpError повертається як є', () => {
    const e = new HttpError(418, 'чайник');
    assert.equal(toHttpError(e), e);
  });

  it('"не знайдено" -> 404', () => {
    assert.equal(toHttpError(new Error('Покупця не знайдено або акаунт видалено')).status, 404);
    assert.equal(toHttpError(new Error('Деякі ігри не знайдено в базі')).status, 404);
    assert.equal(toHttpError(new Error('Замовлення не знайдено')).status, 404);
  });

  it('"вже/уже/конфлікт" -> 409', () => {
    assert.equal(toHttpError(new Error('Ви вже залишили відгук на цю гру')).status, 409);
    assert.equal(toHttpError(new Error('Акаунт уже деактивовано')).status, 409);
    assert.equal(toHttpError(new Error('Конфлікт версій: гру вже змінив інший користувач')).status, 409);
  });

  it('помилки вхідних даних -> 400', () => {
    assert.equal(toHttpError(new Error('Невірний ID покупця')).status, 400);
    assert.equal(toHttpError(new Error('Кошик порожній')).status, 400);
    assert.equal(toHttpError(new Error('Невідомий спосіб оплати')).status, 400);
    assert.equal(toHttpError(new Error('У кошику є однакові ігри')).status, 400);
  });

  it('порушення бізнес-правил -> 422', () => {
    assert.equal(toHttpError(new Error('Недостатньо коштів на гаманці')).status, 422);
    assert.equal(toHttpError(new Error('Гра "X" недоступна для покупки')).status, 422);
    assert.equal(toHttpError(new Error('Не можна видалити оплачене замовлення')).status, 422);
  });

  it('коди Prisma', () => {
    assert.equal(toHttpError({ code: 'P2002' }).status, 409);
    assert.equal(toHttpError({ code: 'P2034' }).status, 409);
    assert.equal(toHttpError({ code: 'P2025' }).status, 404);
    assert.equal(toHttpError({ code: 'P2003' }).status, 422);
    assert.equal(toHttpError({ code: 'P2004' }).status, 422);
    assert.equal(toHttpError({ code: 'P2999' }).status, 500);
  });

  it('порушення CHECK без коду -> 422', () => {
    const e = new Error('new row for relation "users" violates check constraint "users_wallet_balance_non_negative"');
    assert.equal(toHttpError(e).status, 422);
  });

  it('програмні помилки і не-Error -> 500 без витоку деталей', () => {
    const t = toHttpError(new TypeError('x is not a function'));
    assert.equal(t.status, 500);
    assert.doesNotMatch(t.message, /x is not a function/);
    assert.equal(toHttpError('рядок').status, 500);
    assert.equal(toHttpError(undefined).status, 500);
  });

  it('помилки клієнта Prisma -> 500', () => {
    const e = new Error('Can not connect');
    e.name = 'PrismaClientInitializationError';
    assert.equal(toHttpError(e).status, 500);
  });
});
