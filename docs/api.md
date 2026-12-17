# HTTP API

Сервер запускається разом із застосунком (`src/index.js`), порт береться зі змінної `PORT` (за замовчуванням `3000`).
Усі відповіді в форматі JSON. HTTP-шар написаний на вбудованому модулі `node:http` (без Express), код у `src/api`:

| Файл | Що робить |
|------|-----------|
| `server.js` | створює сервер, розбирає запит, викликає обробник, формує відповідь |
| `router.js` | простий роутер (метод + шлях з параметрами `:id`) |
| `routes.js` | список усіх ендпоінтів, розбір параметрів і виклик сервісів |
| `http_utils.js` | читання JSON з тіла, перевірка параметрів (`limit`, `id`, дати тощо) |
| `http_errors.js` | переклад помилок сервісів і Prisma у HTTP-статуси |

Бізнес-логіка тут не дублюється: ендпоінти викликають ті самі сервіси та репозиторії, що й тести.

## Ендпоінти

| Метод | Шлях | Що робить | Функція |
|-------|------|-----------|---------|
| GET | `/health` | перевірка, що сервер працює | - |
| GET | `/api/apps` | каталог ігор | `getCatalog` |
| GET | `/api/users/:id/library` | бібліотека користувача | `getUserLibrary` |
| GET | `/api/users/:id/orders` | замовлення користувача з іграми | `getUserOrders` |
| GET | `/api/apps/:id/reviews` | відгуки на гру | `getAppReviews` |
| GET | `/api/reports/top-games` | топ ігор у кожній категорії | `getTopGamesByCategory` |
| GET | `/api/reports/monthly-revenue` | дохід по категоріях за місяцями | `getMonthlyRevenueByCategory` |
| POST | `/api/orders` | покупка (кошик, подарунок) | `createPurchase` |
| POST | `/api/reviews` | створення відгуку | `createReview` |
| PATCH | `/api/apps/:id` | зміна ціни/доступності з версією | `updateAppWithOptimisticLock` |
| POST | `/api/orders/:id/refund` | повернення замовлення | `refundOrder` |
| DELETE | `/api/orders/:id` | видалення неоплаченого замовлення (hard delete) | `deleteUncompletedOrder` |
| DELETE | `/api/users/:id` | деактивація користувача (soft delete) | `deactivateUser` |

### Параметри запитів (query)

- `/api/apps`: `categoryId`, `minPrice`, `maxPrice`, `limit` (1-100, за замовчуванням 10), `offset`
- `/api/users/:id/library`: `limit`, `offset`
- `/api/users/:id/orders`: `status` (`pending`, `canceled`, `completed`), `limit`, `offset`
- `/api/apps/:id/reviews`: `isRecommended` (`true` або `false`), `limit`, `offset`
- `/api/reports/top-games`: `topN` (за замовчуванням 3), `minRevenue`
- `/api/reports/monthly-revenue`: `from`, `to` (обов'язкові, наприклад `2026-01-01`), `minRevenue`

### Тіло запитів (JSON)

| Ендпоінт | Тіло |
|----------|------|
| `POST /api/orders` | `{ "buyerId": 1, "receiverId": 2, "appIds": [1, 3], "paymentMethod": "digital_wallet" }` (`receiverId` необов'язковий; способи оплати: `credit_card`, `google_pay`, `apple_pay`, `paypal`, `digital_wallet`) |
| `POST /api/reviews` | `{ "userId": 1, "appId": 2, "isRecommended": true, "content": "Класна гра" }` |
| `PATCH /api/apps/:id` | `{ "expectedVersion": 1, "price": "24.99", "is_available": true }` (потрібно `price` або `is_available`) |
| `POST /api/orders/:id/refund` | `{ "userId": 1 }` |

## Формат помилок

```json
{ "error": { "status": 404, "message": "Покупця не знайдено або акаунт видалено" } }
```

| Статус | Коли |
|--------|------|
| 200 / 201 | успіх / створено |
| 204 | відповідь на `OPTIONS` (CORS) |
| 400 | некоректні дані: не число, порожній кошик, невірний JSON, невідомий спосіб оплати |
| 404 | користувача, гру, замовлення не знайдено; невідомий маршрут |
| 405 | метод не підтримується для маршруту (у заголовку `Allow` доступні методи) |
| 409 | конфлікт: гра вже в бібліотеці, відгук уже є, конфлікт версій, акаунт уже деактивовано |
| 413 | тіло запиту більше 1 МБ |
| 422 | порушено бізнес-правило: недостатньо коштів, гра недоступна, мало годин для відгуку, повернення після 2 годин |
| 500 | внутрішня помилка (деталі в лог, користувачу не показуються) |

Статус визначається в `http_errors.js` за типом помилки (коди Prisma, наприклад `P2002` -> 409) і за текстом повідомлення сервісів
(`не знайдено` -> 404, `вже`/`уже`/`Конфлікт` -> 409, ...). Це простий підхід, який не потребує зміни сервісів.
Альтернатива: власні класи помилок (`NotFoundError`, `ConflictError`) в сервісах і перевірка `instanceof`.

## Приклади (curl)

```bash
# каталог: категорія 2, ціна 10-60, перша сторінка
curl "http://localhost:3000/api/apps?categoryId=2&minPrice=10&maxPrice=60&limit=10&offset=0"

# покупка двох ігор з гаманця
curl -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -d '{"buyerId":1,"appIds":[1,3],"paymentMethod":"digital_wallet"}'

# відгук
curl -X POST http://localhost:3000/api/reviews \
  -H "Content-Type: application/json" \
  -d '{"userId":1,"appId":1,"isRecommended":true,"content":"Топ"}'

# зміна ціни (версію беремо з каталогу/гри)
curl -X PATCH http://localhost:3000/api/apps/1 \
  -H "Content-Type: application/json" \
  -d '{"expectedVersion":1,"price":"34.99"}'

# повернення замовлення 5
curl -X POST http://localhost:3000/api/orders/5/refund \
  -H "Content-Type: application/json" -d '{"userId":1}'

# бібліотека, замовлення, відгуки
curl http://localhost:3000/api/users/1/library
curl "http://localhost:3000/api/users/1/orders?status=completed"
curl "http://localhost:3000/api/apps/1/reviews?isRecommended=true"

# звіти
curl "http://localhost:3000/api/reports/top-games?topN=3"
curl "http://localhost:3000/api/reports/monthly-revenue?from=2026-01-01&to=2027-01-01"

# видалення
curl -X DELETE http://localhost:3000/api/orders/7
curl -X DELETE http://localhost:3000/api/users/4
```

## Обмеження (чого в API немає)

- **Немає автентифікації.** `userId` / `buyerId` клієнт передає сам, тому будь-хто може діяти від імені будь-якого користувача.
  У реальному проєкті потрібні логін, токени (JWT/сесії) і перевірка, що `userId` належить поточному користувачу.
- Немає rate limiting і логування в файл (тільки рядок у консоль на кожен запит).
- Заголовки CORS відкриті для всіх (`*`), це зручно для розробки, але не для продакшну.
