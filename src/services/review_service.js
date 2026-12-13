const { prisma } = require('../db/prisma');
const { validateReviewData } = require('../validators/review_validator');

const MIN_PLAYTIME_FOR_REVIEW = 2; // годин (так само, як CHECK в БД)

async function createReview(inputData) {
  const { userId, appId, isRecommended, content } = validateReviewData(inputData);

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { user_id: userId } });
      if (!user || user.deleted_at !== null) {
        throw new Error('Користувача не знайдено або акаунт видалено');
      }// перевірка чи автор існує і не видалений

      const app = await tx.app.findUnique({ where: { app_id: appId } });
      if (!app) {
        throw new Error('Гру не знайдено');
      }

      const libraryItem = await tx.userLibrary.findUnique({
        where: { user_id_app_id: { user_id: userId, app_id: appId } },
      });
      if (!libraryItem) {
        throw new Error('Залишити відгук можна тільки на гру з вашої бібліотеки');
      }// відгук тільки від власника гри

      if (libraryItem.playtime_hours < MIN_PLAYTIME_FOR_REVIEW) {
        throw new Error(`Щоб залишити відгук, потрібно награти мінімум ${MIN_PLAYTIME_FOR_REVIEW} год`);
      }

      const existing = await tx.review.findUnique({
        where: { user_id_app_id: { user_id: userId, app_id: appId } },
      });
      if (existing) {
        throw new Error('Ви вже залишили відгук на цю гру');
      }// один відгук на гру від одного користувача

      return tx.review.create({
        data: {
          user_id: userId,
          app_id: appId,
          is_recommended: isRecommended,
          playtime_at_review: libraryItem.playtime_hours, // фіксуємо скільки награно на момент відгуку
          content,
        },
      });
    });
  } catch (e) {
    // якщо два запити пройшли перевірку одночасно, спрацює UNIQUE (user_id, app_id)
    if (e.code === 'P2002') {
      throw new Error('Ви вже залишили відгук на цю гру');
    }
    throw e;
  }
}

module.exports = { createReview };
