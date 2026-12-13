const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { validateReviewData, MAX_CONTENT_LENGTH } = require('../../src/validators/review_validator');

const valid = { userId: 1, appId: 2, isRecommended: true, content: '  Класна гра  ' };

describe('Валідатор відгуку', () => {
  it('пропускає коректні дані і обрізає пробіли в тексті', () => {
    const res = validateReviewData(valid);
    assert.equal(res.content, 'Класна гра');
    assert.equal(res.isRecommended, true);
  });

  it('дозволяє відгук без тексту', () => {
    assert.equal(validateReviewData({ ...valid, content: undefined }).content, null);
  });

  it('не пропускає невірний userId або appId', () => {
    assert.throws(() => validateReviewData({ ...valid, userId: 0 }), /ID користувача/);
    assert.throws(() => validateReviewData({ ...valid, appId: 'x' }), /ID гри/);
  });

  it('вимагає true/false в isRecommended', () => {
    assert.throws(() => validateReviewData({ ...valid, isRecommended: 'yes' }), /рекомендуєте/);
  });

  it('не пропускає занадто довгий текст', () => {
    assert.throws(
      () => validateReviewData({ ...valid, content: 'a'.repeat(MAX_CONTENT_LENGTH + 1) }),
      /довшим/
    );
  });
});
