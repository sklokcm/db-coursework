### Запит 1: Топ найприбутковіших ігор у кожній категорії

Бізнес-питання:
Які ігри приносять найбільший дохід у межах кожної жанрової категорії та яка їхня середня ціна продажу?

SQL-запит:

```sql
 WITH category_sales AS (
      SELECT c.category_id, c.category_name, a.app_id, a.title, 
      COUNT(DISTINCT o.order_id)::int AS sales_count,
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
    SELECT category_id, category_name, app_id, title, sales_count, total_revenue, avg_price, rank_in_category 
    FROM category_sales
    WHERE rank_in_category <= ${topN}
    ORDER BY category_name, rank_in_category;
```
Пояснення:
- JOIN таблиць categories, app_categories, apps, order_items, orders
- Використання CTE для попередньої агрегації продажів за кожною грою в розрізі категорій
- Фільтрація виключно оплачених та завершених замовлень
- Агрегація кількості унікальних замовлень, загальної виручки та середньої ціни продажу з відсіканням нульових/мінімальних продажів через HAVING
- Ранжування ігор всередині кожної категорії за спаданням виручки за допомогою віконної функції ROW_NUMBER() OVER (PARTITION BY c.category_id ...) та відбір лідерів

Приклад виводу:
| category_id | category_name | app_id | titlesales_count |total_revenue |avg_price | rank_in_category |
|-------------|---------------|--------|------------------|--------------|----------|------------------|
| 1 | Action | 1 | Shadows of Buntwelt | 14 | 559.86 | 39.99 | 1 | 
| 1 | Action | 3 | Cyber Drift 2088 | 9 | 269.91 | 29.99 | 2 | 
| 2 | RPG | 1 | Shadows of Buntwelt | 14 | 559.86 | 39.99 | 1 | 
| 2 | RPG | 2 | Trench Chronicles | 11 | 164.89 | 14.99 | 2 |