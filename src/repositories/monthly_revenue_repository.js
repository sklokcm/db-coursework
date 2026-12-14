const { prisma } = require('../db/prisma');

// Дохід по категоріях за місяцями (тільки оплачені замовлення)
async function getMonthlyRevenueByCategory({ from, to, minRevenue = 0 } = {}) {
  if (!(from instanceof Date) || isNaN(from) || !(to instanceof Date) || isNaN(to)) {
    throw new Error('from і to мають бути коректними датами');
  }
  if (from >= to) {
    throw new Error('Дата from має бути раніше за to');
  }
  if (typeof minRevenue !== 'number' || isNaN(minRevenue) || minRevenue < 0) {
    throw new Error('minRevenue має бути невід’ємним числом');
  }

  const rows = await prisma.$queryRaw`
    SELECT
      c.category_name AS category,
      to_char(date_trunc('month', o.order_date), 'YYYY-MM') AS month,
      COUNT(DISTINCT o.order_id)::int AS order_count,
      ROUND(SUM(oi.price_at_purchase), 2)::float8 AS total_revenue
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.order_id
    JOIN app_categories ac ON ac.app_id = oi.app_id
    JOIN categories c ON c.category_id = ac.category_id
    WHERE o.status = 'completed'
      AND o.order_date >= ${from}::timestamptz
      AND o.order_date < ${to}::timestamptz
    GROUP BY c.category_name, date_trunc('month', o.order_date)
    HAVING SUM(oi.price_at_purchase) > ${minRevenue}::numeric
    ORDER BY month DESC, total_revenue DESC, category ASC;
  `;

  return rows.map((r) => ({
    category: r.category,
    month: r.month,
    order_count: Number(r.order_count),
    total_revenue: Number(r.total_revenue),
  }));
}

module.exports = { getMonthlyRevenueByCategory };
