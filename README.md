# Game Store (Цифровий магазин відеоігор)
Back-end модуль платформи цифрової дистрибуції відеоігор. Система забезпечує керування каталогом ігор та видавців, обліковими записами користувачів, транзакційне оформлення покупок і подарунків із балансу гаманця, оптимістичне блокування при оновленні товарів, систему відгуків, списків бажаного, досягнень та аналітичну звітність продажів.
### Члени команди
* Бойчук Андрій Олександрович IM-53 @sklokcm
* Дашук Антон Сергійович ІМ-53 @fntksnd11
---
## Технологічний стек
* Мова програмування та середовище виконання: JavaScript (Node.js v22+)
* СУБД: PostgreSQL 17.5
* ORM: Prisma 17.10.1
* Фреймворк тестування: вбудований тестовий раннер Node.js 
* Контейнеризація: Docker та Docker Compose
---
## Інструкції з налаштування
1. Клонуйте репозиторій
2. Створіть файл змінних оточення `.env` у корені проєкту
3. Запустіть сервіси: `docker-compose up -d`
4. Застосуйте міграції `npx prisma migrate deploy`
5. Наповніть базу початковими тестовими даими `npx prisma db seed`
---
## Запуск додатку 
* Запуск у докер контейнері: `docker compose logs -f app`
* Локальний запуск: `node src/index.js`
---
## Запуск тестів
* Запустити всі модульні та інтеграційні тести зі звітом про покриття коду: `npm run test:coverage`
* Запустити всі тести без звіту покриття: `npm run test`
* Запустити конкретний тестовий файл(приклад): `node --test test/integration/purchase_service_test.js`
---
## Огляд структури 
```text
coursework/
├── docs/                       # ER-діаграма, опис таблиць та аналітичних запитів
├── prisma/
│   ├── migrations/             # SQL-міграції
│   ├── schema.prisma           # схема БД
│   └── seed.js                 # Скрипт початкового наповнення БД
├── src/
│   ├── db/
│   │   └── prisma.js           # Ініціалізація та експорт PrismaClient
│   ├── repositories/           # Шар доступу до даних
│   │   ├── app_reviews_repository.js       # Вибірка відгуків до гри 
│   │   ├── catalog_repository.js           # Вибірка каталогу ігор
│   │   └── monthly_revenue_repository.js   # Аналітика доходів по категоріях за місяцями
│   │   └── top_games_repository.js         # Аналітика доходів ігор за категоріями 
│   │   └── user_library_repository.js      # Вибірка ігор з біліотеки користувача
│   │   └── user_orders_repository.js       # Вибірка історії замовлень користувача
│   ├── services/               # Шар бізнес-логіки та транзакцій
│   │   ├── app_update_service.js       # Оновлення гри з оптимістичним блокуванням
│   │   ├── order_delete.service.js     # Жорстке видалення незавершених замовлень
│   │   ├── order_refund.service.js     # Повернення оплаченого замовлення з песимістичним блокуванням
│   │   ├── purchase_service.js         # Транзакційне оформлення покупки
│   │   ├── review_service.js           # Cтворення відгуку
│   │   └── user_deactivate_service.js  # М'яке видалення користувача
│   ├── validators/             # Валідація вхідних даних до звернення в БД
│   │   └── purchase_validator.js       # Перевірка кошика, дублікатів та способу оплати
│   │   └── review_validator.js         # Перевірка наповнення відгуку
│   └── index.js                # Точка входу застосунку
├── test/
│   ├── integration/            # Інтеграційні тести з реальною БД PostgreSQL
│   └── unit/                   # Модульні тести валідаторів без підключення до БД
├── README.md                   # Основна документація 
├── CONTRIBUTIONS.md            # Внески команди 
├── docker-compose.yml          # Конфігурація контейнерів PostgreSQL та Node.js
├── Dockerfile                  # Інструкція збірки образу застосунку
├── package.json                
└── .gitignore                  
```
---
## Приклади використання
* Оформлення покупки
```js
const { createPurchase } = require('./src/services/purchase_service');

const order = await createPurchase({
  buyerId: 1,
  receiverId: 2,
  appIds: [1, 3],
  paymentMethod: 'digital_wallet',
});
```
* Жорстке видалення неоплачуваного замовлення 
```js
const { deleteUncompletedOrder } = require('./src/services/order_delete_service');

const result = await deleteUncompletedOrder(15);
```
* М'яке видалення користувача
```js
const { deactivateUser } = require('./src/services/user_deactivate_service');

const result = await deactivateUser(4);
// Повертає: { userId: 4, deactivated: true, wishlistCleared: 2 }
```
* Аналітика доходів за місяцями
```js
const { getMonthlyRevenueByCategory } = require('./src/repositories/monthly_revenue_repository');

const monthlyRevenue = await getMonthlyRevenueByCategory({
  from: new Date('2026-01-01'),
  to: new Date('2026-12-31'),
  minRevenue: 10,
});
```