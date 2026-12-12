const { prisma } = require('../db/prisma');

async function getTopGamesByCategory({ topN = 3, minRevenue = 0 } = {}) {
  const rows = await prisma.$queryRaw`
   WITH category_sales AS (
      SELECT c.category_id, c.category_name, a.app_id, a.title, COUNT(DISTINCT o.order_id)::int AS sales_count,
SUM(oi.price_at_purchase) AS total_revenue, ROUND(AVG(oi.price_at_purchase), 2) AS avg_price,
ROW_NUMBER() OVER (PARTITION BY c.category_id ORDER BY SUM(oi.price_at_purchase) DESC, 
COUNT(DISTINCT o.order_id) DESC)::int AS rank_in_category
      FROM categories c
      JOIN app_categories ac USING (category_id)
      JOIN apps a USING (app_id)
      JOIN order_items oi USING (app_id)
      JOIN orders o USING (order_id)
      WHERE o.status = 'completed'
      GROUP BY c.category_id, c.category_name, a.app_id, a.title
      HAVING SUM(oi.price_at_purchase) > ${minRevenue}
    )
    SELECT
      category_id, category_name, app_id, title, sales_count, total_revenue, avg_price, rank_in_category FROM category_sales
    WHERE rank_in_category <= ${topN}
    ORDER BY category_name, rank_in_category;
  `;

  return rows;
}

module.exports = { getTopGamesByCategory };