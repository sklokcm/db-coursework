const { prisma } = require('../db/prisma');

// Каталог ігор: тільки доступні, фільтр за категорією та ціною, найдорожчі першими
async function getCatalog({ categoryId, minPrice, maxPrice, limit = 10, offset = 0 } = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error('limit має бути від 1 до 100');
  }
  if (!Number.isInteger(offset) || offset < 0) {
    throw new Error('offset не може бути від’ємним');
  }
  if (minPrice !== undefined && maxPrice !== undefined && Number(minPrice) > Number(maxPrice)) {
    throw new Error('Мінімальна ціна більша за максимальну');
  }

  const where = { is_available: true };

  if (minPrice !== undefined || maxPrice !== undefined) {
    where.price = {};
    if (minPrice !== undefined) where.price.gte = minPrice;
    if (maxPrice !== undefined) where.price.lte = maxPrice;
  }

  if (categoryId !== undefined) {
    where.app_categories = { some: { category_id: categoryId } };
  }

  const items = await prisma.app.findMany({
    where,
    orderBy: [{ price: 'desc' }, { app_id: 'asc' }],
    skip: offset,
    take: limit,
    select: {
      app_id: true,
      title: true,
      app_type: true,
      price: true,
      release_date: true,
      publisher: { select: { publisher_name: true } },
    },
  });
  const total = await prisma.app.count({ where });

  return { items, total, limit, offset };
}

module.exports = { getCatalog };
