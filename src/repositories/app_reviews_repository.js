const { prisma } = require('../db/prisma');

async function getAppReviews(appId, { isRecommended, limit = 10, offset = 0 } = {}) {
  const where = {
    app_id: appId,
    ...(typeof isRecommended === 'boolean' ? { is_recommended: isRecommended } : {}),
    user: {
      deleted_at: null,
    },
  };

  const [items, total] = await Promise.all([
    prisma.review.findMany({
      where,
      include: {
        user: {
          select: { user_id: true, username: true },
        },
      },
      orderBy: [
        { playtime_at_review: 'desc' },
        { created_at: 'desc' },
      ],
      take: limit,
      skip: offset,
    }),
    prisma.review.count({ where }),
  ]);

  return { items, total, limit, offset };
}

module.exports = { getAppReviews };