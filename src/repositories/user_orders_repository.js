const { prisma } = require('../db/prisma');

async function getUserOrders(userId, { status, limit = 10, offset = 0 } = {}) {
  const where = {
    user_id: userId,
    ...(status ? { status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        order_items: {
          include: {
            app: {
              select: { app_id: true, title: true, app_type: true },
            },
          },
        },
      },
      orderBy: { order_date: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.order.count({ where }),
  ]);

  return { items, total, limit, offset };
}

module.exports = { getUserOrders };