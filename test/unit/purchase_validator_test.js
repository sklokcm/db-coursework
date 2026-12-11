const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { validatePurchaseData } = require('../../src/validators/purchase_validator');

describe('PurchaseValidator (Unit Tests)', () => {
  it('валідатор не пропускає порожній кошик', () => {
    assert.throws(
      () => validatePurchaseData({ buyerId: 1, appIds: [], paymentMethod: 'paypal' }),
      /Кошик порожній/
    );
  });

  it('валідатор не пропускає дублікати ігор у кошику', () => {
    assert.throws(
      () => validatePurchaseData({ buyerId: 1, appIds: [5, 5], paymentMethod: 'paypal' }),
      /однакові ігри/
    );
  });

  it('валідатор не пропускає невідомий спосіб оплати', () => {
    assert.throws(
      () => validatePurchaseData({ buyerId: 1, appIds: [1], paymentMethod: 'crypto' }),
      /Невідомий спосіб оплати/
    );
  });
});