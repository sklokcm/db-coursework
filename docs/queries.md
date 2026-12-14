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

---

### Запит 2: Щомісячний дохід за категоріями

Бізнес-питання:
Які категорії ігор приносять найбільше грошей і як це змінюється від місяця до місяця?

SQL-запит:

```sql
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
  AND o.order_date >= $1::timestamptz
  AND o.order_date < $2::timestamptz
GROUP BY c.category_name, date_trunc('month', o.order_date)
HAVING SUM(oi.price_at_purchase) > $3::numeric
ORDER BY month DESC, total_revenue DESC, category ASC;
```

`$1`, `$2`, `$3` - це період (`from`, `to`) і мінімальний дохід (`minRevenue`), їх підставляє Prisma як параметри.

Пояснення:
- JOIN чотирьох таблиць: `orders`, `order_items`, `app_categories`, `categories`
- беруться тільки оплачені замовлення (`completed`), скасовані і ті, що в обробці, не рахуються
- групування за категорією і місяцем (`date_trunc('month', ...)`)
- `COUNT(DISTINCT o.order_id)` потрібен, бо в одному замовленні може бути кілька ігор однієї категорії, і без DISTINCT замовлення порахувалось би кілька разів
- дохід береться з `price_at_purchase`, а не з `apps.price`, щоб враховувати знижки і зміни цін
- `HAVING` відсікає місяці, де дохід категорії не більше `minRevenue`
- якщо в гри кілька категорій, її дохід рахується в кожній з них
- діапазон дат `>=` і `<` дозволяє передавати межі місяців без проблем з останнім днем

Приклад виводу (дані з `test/integration/monthly_revenue_test.js`, період 2020-01-01 - 2020-04-01, `minRevenue` = 0):

| category | month | order_count | total_revenue |
|----------|-------|-------------|---------------|
| RevCatA | 2020-03 | 1 | 30 |
| RevCatA | 2020-02 | 1 | 60 |
| RevCatB | 2020-02 | 1 | 50 |

Функція: `getMonthlyRevenueByCategory` в `src/repositories/monthly_revenue_repository.js`.

## Прості запити

- Каталог ігор (`getCatalog`): `WHERE is_available AND price BETWEEN ... AND категорія` + `ORDER BY price DESC` + `LIMIT/OFFSET`
- Бібліотека користувача (`getUserLibrary`): `user_library JOIN apps` + `ORDER BY playtime_hours DESC` + `LIMIT/OFFSET`
