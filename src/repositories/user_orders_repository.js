const { prisma } = require('../db/prisma');

async function getUserOrders(userId, { status, limit = 10, offset = 0 } = {}) {
  const statusFilter = status || null;

  const items = await prisma.$queryRaw`
    SELECT order_id, order_date, total_amount, payment_method, status, app_id, title AS app_title, app_type, price_at_purchase FROM orders 
    JOIN order_items USING (order_id)
    JOIN apps USING (app_id)
    WHERE user_id = ${userId} AND (${statusFilter}::payment_status IS NULL OR status = ${statusFilter}::payment_status)
    ORDER BY order_date DESC, order_id DESC
    LIMIT ${limit} OFFSET ${offset};
  `;

  const [{ total }] = await prisma.$queryRaw`
    SELECT COUNT(DISTINCT order_id)::int AS total FROM orders
    WHERE user_id = ${userId} AND (${statusFilter}::payment_status IS NULL OR status = ${statusFilter}::payment_status);
  `;

  return { items, total, limit, offset };
}

module.exports = { getUserOrders };