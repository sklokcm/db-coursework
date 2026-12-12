const { prisma } = require('../db/prisma');

async function getAppReviews(appId, { isRecommended, limit = 10, offset = 0 } = {}) {
  const recommendedFilter = typeof isRecommended === 'boolean' ? isRecommended : null;

  const items = await prisma.$queryRaw`
    SELECT review_id, app_id, is_recommended, playtime_at_review, content, r.created_at, user_id, username FROM reviews r
    JOIN users USING (user_id)
    WHERE app_id = ${appId} AND deleted_at IS NULL
    AND (${recommendedFilter}::boolean IS NULL OR is_recommended = ${recommendedFilter}::boolean)
    ORDER BY playtime_at_review DESC, r.created_at DESC
    LIMIT ${limit} OFFSET ${offset};
  `;

  const [{ total }] = await prisma.$queryRaw`
    SELECT COUNT(*)::int AS total FROM reviews 
    JOIN users USING (user_id)
    WHERE app_id = ${appId} AND deleted_at IS NULL AND (${recommendedFilter}::boolean IS NULL OR is_recommended = ${recommendedFilter}::boolean);
  `;

  return { items, total, limit, offset };
}

module.exports = { getAppReviews };