const MAX_CONTENT_LENGTH = 5000;

function validateReviewData({ userId, appId, isRecommended, content }) {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Невірний ID користувача');
  }

  if (!Number.isInteger(appId) || appId <= 0) {
    throw new Error('Невірний ID гри');
  }

  if (typeof isRecommended !== 'boolean') {
    throw new Error('Потрібно вказати, чи рекомендуєте ви гру (true/false)');
  }

  if (content !== undefined && content !== null) {
    if (typeof content !== 'string') {
      throw new Error('Текст відгуку має бути рядком');
    }
    if (content.length > MAX_CONTENT_LENGTH) {
      throw new Error(`Текст відгуку не може бути довшим за ${MAX_CONTENT_LENGTH} символів`);
    }
  }

  return {
    userId,
    appId,
    isRecommended,
    content: content ? content.trim() : null,
  };
}

module.exports = { validateReviewData, MAX_CONTENT_LENGTH };
