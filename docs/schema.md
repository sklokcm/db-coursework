## Схема 
```mermaid
erDiagram
    USER {
        int user_id PK
        varchar(50) username
        varchar(100) email UK
        varchar(128) password_hash
        decimal wallet_balance
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    PUBLISHER {
        int publisher_id PK
        varchar(100) publisher_name UK
        varchar(2048) website
        varchar(100) support_email
    }

    APP {
        int app_id PK
        int publisher_id FK
        int parent_game_id FK
        varchar(150) title UK
        app_type app_type
        varchar(4000) description
        decimal price
        date release_date
        boolean is_available
        int version
        timestamptz created_at
        timestamptz updated_at
    }

    CATEGORY {
        int category_id PK
        varchar(50) category_name UK
        varchar(4000) description
    }

    APP_CATEGORY {
        int category_id PK, FK
        int app_id PK, FK
    }

    WISHLIST {
        int user_id PK, FK
        int app_id PK, FK
        timestamptz added_date
    }

    ORDER {
        int order_id PK
        int user_id FK
        int receiver_id FK
        timestamptz order_date
        decimal total_amount
        payment_method payment_method
        payment_status status
    }

    ORDER_ITEM {
        int order_id PK, FK
        int app_id PK, FK
        decimal price_at_purchase
    }

    USER_LIBRARY {
        int user_id PK, FK
        int app_id PK, FK
        int playtime_hours
        timestamptz added_date
    }

    REVIEW {
        int review_id PK
        int user_id FK
        int app_id FK
        boolean is_recommended
        int playtime_at_review
        varchar(5000) content
        timestamptz created_at
    }

    REVIEW_COMMENT {
        int comment_id PK
        int review_id FK
        int user_id FK
        varchar(1000) content
        timestamptz created_at
    }

    ACHIEVEMENT {
        int achievement_id PK
        int app_id FK
        varchar(100) name
        varchar(500) description
        int points
    }

    PUBLISHER ||--o{ APP : "publishes"
    APP ||--o{ APP : "has DLC"
    APP ||--o{ APP_CATEGORY : "categorized in"
    CATEGORY ||--o{ APP_CATEGORY : "contains"
    APP ||--o{ ACHIEVEMENT : "defines"

    USER ||--o{ WISHLIST : "adds to"
    APP ||--o{ WISHLIST : "wishlisted in"

    USER ||--o{ ORDER : "buys"
    USER ||--o{ ORDER : "receives"
    ORDER ||--|{ ORDER_ITEM : "includes"
    APP ||--o{ ORDER_ITEM : "sold as"

    USER ||--o{ USER_LIBRARY : "owns"
    APP ||--o{ USER_LIBRARY : "owned by"

    USER ||--o{ REVIEW : "writes"
    APP ||--o{ REVIEW : "reviewed in"
    REVIEW ||--o{ REVIEW_COMMENT : "has"
    USER ||--o{ REVIEW_COMMENT : "comments on"
```
## Таблиця: `Users`

Призначення: Зберігає інформацію про облікові записи користувачів платформи  

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| user_id | SERIAL | PRIMARY KEY | Унікальний ідентифікатор користувача |
| username | VARCHAR(50) | NOT NULL | Відображуване ім'я користувача |
| email | VARCHAR(100) | UNIQUE, NOT NULL |	Електронна пошта користувача |
| password_hash | VARCHAR(128) | NOT NULL |	Хешований пароль |
| wallet_balance | DECIMAL(10, 2) |	NOT NULL, DEFAULT 0, CHECK (wallet_balance >= 0) | Поточний баланс внутрішнього гаманця |
| created_at | TIMESTAMPTZ(6) |	NOT NULL, DEFAULT NOW() | Дата та час реєстрації облікового запису |
| updated_at| TIMESTAMPTZ(6) | NOT NULL, DEFAULT NOW() | Дата та час останнього оновлення запису |
| deleted_at | TIMESTAMPTZ(6) | NULL | Мітка часу м'якого видалення облікового запису |

### Індекси:
- Унікальний індекс на `email` (автоматично створений обмеженням UNIQUE для швидкого пошуку при вході)
- `idx_users_deleted_at` на `deleted_at` (для швидкої фільтрації активних користувачів)

### Зв'язки:
- Один-до-багатьох з `orders` через `user_id` (користувач як покупець замовлення)
- Один-до-багатьох з `orders` через `receiver_id` (користувач як отримувач придбаної гри або подарунка)
- Один-до-багатьох з `user_library` (ігри, що належать користувачу)
- Один-до-багатьох з `wishlist` (ігри, що лежать в списку бажаного)
- Один-до-багатьох з `reviews` (відгуки, залишені користувачем)
- Один-до-багатьох з `review_comments` (коментарі користувача до відгуків)

## Таблиця: `Publishers`

Призначення: Зберігає довідкову інформацію про видавців та розробників ігор

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| publisher_id | SERIAL | PRIMARY KEY | Унікальний ідентифікатор видавця |
| publisher_name | VARCHAR(100) | UNIQUE, NOT NULL | Офіційна назва видавця |
| website | VARCHAR(2048) | NULL | Посилання на офіційний вебсайт видавця |
| support_email | VARCHAR(100) | NOT NULL | Електронна пошта служби підтримки |

### Індекси:
- Унікальний індекс на `publisher_name` (автоматично створений обмеженням UNIQUE)

### Зв'язки:
- Один-до-багатьох з `apps` (один видавець може випускати багато ігор та доповнень)

## Таблиця: `Apps`

Призначення: Зберігає каталог ігор та доповнень (DLC), їхню вартість, статус доступності та версію запису

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| app_id | SERIAL | PRIMARY KEY | Унікальний ідентифікатор застосунку (гри або DLC) |
| publisher_id | INT | FOREIGN KEY (`publishers.publisher_id`), NOT NULL, ON DELETE RESTRICT | Ідентифікатор видавця |
| parent_game_id | INT | FOREIGN KEY (`apps.app_id`), NULL, ON DELETE RESTRICT | Посилання на базову гру (`NULL` для основних ігор, заповнюється для DLC) |
| title | VARCHAR(150) | UNIQUE, NOT NULL | Назва гри або доповнення |
| app_type | app_type (ENUM) | NOT NULL | Тип продукту (`game` або `dlc`) |
| description | VARCHAR(4000) | NULL | Опис гри або доповнення |
| price | DECIMAL(10, 2) | NOT NULL, CHECK (price >= 0) | Поточна ціна продукту |
| release_date | DATE | NOT NULL | Дата релізу |
| is_available | BOOLEAN | NOT NULL, DEFAULT TRUE | Прапорець доступності для придбання в магазині |
| version | INT | NOT NULL, DEFAULT 1 | Лічильник версії рядка для оптимістичного блокування |
| created_at | TIMESTAMPTZ(6) | NOT NULL, DEFAULT NOW() | Дата та час додавання продукту в каталог |
| updated_at | TIMESTAMPTZ(6) | NOT NULL, DEFAULT NOW() | Дата та час останнього оновлення інформації про продукт |

### Індекси:
- Унікальний індекс на `title` (автоматично створений обмеженням UNIQUE)
- `idx_apps_publisher_id` на `publisher_id` (для фільтрації каталогу за видавцем)
- `idx_apps_price` на `price` (для сортування та фільтрації за діапазоном цін)

### Зв'язки:
- Багато-до-одного з `publishers` (кожен застосунок належить одному видавцю)
- Рекурсивний зв'язок один-до-багатьох з `apps` через `parent_game_id` (базова гра може мати кілька доповнень DLC)
- Один-до-багатьох з `app_categories` (прив'язка застосунку до категорій)
- Один-до-багатьох з `order_items` (позиції замовлень, у яких фігурує застосунок)
- Один-до-багатьох з `user_library` (записи про володіння грою користувачами)
- Один-до-багатьох з `wishlist` (додавання гри у списки бажаного)
- Один-до-багатьох з `reviews` (відгуки користувачів про застосунок)
- Один-до-багатьох з `achievements` (ігрові досягнення застосунку)

## Таблиця: `Categories`

Призначення: Зберігає довідник ігрових категорій

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| category_id | SERIAL | PRIMARY KEY | Унікальний ідентифікатор категорії |
| category_name | VARCHAR(50) | UNIQUE, NOT NULL | Назва жанру або категорії |
| description | VARCHAR(4000) | NULL | Детальний опис категорії |

### Індекси:
- Унікальний індекс на `category_name` (автоматично створений обмеженням UNIQUE)

### Зв'язки:
- Один-до-багатьох з `app_categories` (зв'язуюча таблиця для реалізації зв'язку багато-до-багатьох із `apps`)

## Таблиця: `AppCategories`

Призначення: Проміжна таблиця для реалізації зв'язку багато-до-багатьох між іграми та категоріями

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| category_id | INT | PRIMARY KEY, FOREIGN KEY (`categories.category_id`), ON DELETE CASCADE | Ідентифікатор категорії |
| app_id | INT | PRIMARY KEY, FOREIGN KEY (`apps.app_id`), ON DELETE CASCADE | Ідентифікатор застосунку |

### Індекси:
- Складений первинний ключ `(category_id, app_id)`
- `idx_app_categories_app_id` на `app_id` (для швидкого пошуку всіх категорій конкретної гри)

### Зв'язки:
- Багато-до-одного з `categories`
- Багато-до-одного з `apps`

## Таблиця: `Wishlist`

Призначення: Зберігає список бажаних ігор та доповнень користувачів

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| user_id | INT | PRIMARY KEY, FOREIGN KEY (`users.user_id`), ON DELETE CASCADE | Ідентифікатор користувача |
| app_id | INT | PRIMARY KEY, FOREIGN KEY (`apps.app_id`), ON DELETE CASCADE | Ідентифікатор бажаного застосунку |
| added_date | TIMESTAMPTZ(6) | NOT NULL, DEFAULT NOW() | Дата та час додавання гри до списку бажаного |

### Індекси:
- Складений первинний ключ `(user_id, app_id)` (гарантує, що одну й ту саму гру не можна додати в бажане двічі)

### Зв'язки:
- Багато-до-одного з `users`
- Багато-до-одного з `apps`

## Таблиця: `Orders`

Призначення: Зберігає інформацію про замовлення користувачів

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| order_id | SERIAL | PRIMARY KEY | Унікальний ідентифікатор замовлення |
| user_id | INT | FOREIGN KEY (`users.user_id`), NOT NULL, ON DELETE RESTRICT | Ідентифікатор покупця, який оплачує замовлення |
| receiver_id | INT | FOREIGN KEY (`users.user_id`), NOT NULL, ON DELETE RESTRICT | Ідентифікатор отримувача ігор (збігається з `user_id` при купівлі для себе) |
| order_date | TIMESTAMPTZ(6) | NOT NULL, DEFAULT NOW() | Дата та час оформлення замовлення |
| total_amount | DECIMAL(10, 2) | NOT NULL, CHECK (total_amount >= 0) | Загальна сума замовлення |
| payment_method | payment_method (ENUM) | NOT NULL | Спосіб оплати |
| status | payment_status (ENUM) | NOT NULL, DEFAULT `completed` | Статус оплати |

### Індекси:
- `idx_orders_user_id` на `user_id` (для вибірки історії замовлень користувача)
- `idx_orders_status_order_date` на `(status, order_date)` (для аналітичних звітів за завершеними замовленнями за період)

### Зв'язки:
- Багато-до-одного з `users` через `user_id` (покупець)
- Багато-до-одного з `users` через `receiver_id` (отримувач)
- Один-до-багатьох з `order_items` (перелік ігор у складі замовлення)

## Таблиця: `OrderItems`

Призначення: Зберігає окремі позиції у складі кожного замовлення з фіксацією ціни на момент покупки

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| order_id | INT | PRIMARY KEY, FOREIGN KEY (`orders.order_id`), ON DELETE CASCADE | Ідентифікатор замовлення |
| app_id | INT | PRIMARY KEY, FOREIGN KEY (`apps.app_id`), ON DELETE RESTRICT | Ідентифікатор придбаного застосунку |
| price_at_purchase | DECIMAL(10, 2) | NOT NULL, CHECK (price_at_purchase >= 0) | Фактична ціна продукту на момент купівлі (з урахуванням знижок) |

### Індекси:
- Складений первинний ключ `(order_id, app_id)`

### Зв'язки:
- Багато-до-одного з `orders` 
- Багато-до-одного з `apps`

## Таблиця: `UserLibrary`

Призначення: Зберігає бібліотеку придбаних ігор кожного користувача та кількість награних годин

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| user_id | INT | PRIMARY KEY, FOREIGN KEY (`users.user_id`), ON DELETE CASCADE | Ідентифікатор власника гри |
| app_id | INT | PRIMARY KEY, FOREIGN KEY (`apps.app_id`), ON DELETE CASCADE | Ідентифікатор застосунку в бібліотеці |
| playtime_hours | INT | NOT NULL, DEFAULT 0, CHECK (playtime_hours >= 0) | Кількість годин, проведених у грі |
| added_date | TIMESTAMPTZ(6) | NOT NULL, DEFAULT NOW() | Дата та час додавання гри до бібліотеки |

### Індекси:
- Складений первинний ключ `(user_id, app_id)`
- `idx_user_library_app_id` на `app_id` (для підрахунку кількості власників конкретної гри)

### Зв'язки:
- Багато-до-одного з `users`
- Багато-до-одного з `apps`

## Таблиця: `Reviews`

Призначення: Зберігає відгуки користувачів про ігри та доповнення

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| review_id | SERIAL | PRIMARY KEY | Унікальний ідентифікатор відгуку |
| user_id | INT | FOREIGN KEY (`users.user_id`), NOT NULL, ON DELETE CASCADE | Ідентифікатор автора відгуку |
| app_id | INT | FOREIGN KEY (`apps.app_id`), NOT NULL, ON DELETE CASCADE | Ідентифікатор гри, про яку написано відгук |
| is_recommended | BOOLEAN | NOT NULL | Оцінка користувача (`true` або `false`) |
| playtime_at_review | INT | NOT NULL, CHECK (playtime_at_review >= 0) | Награний час на момент публікації відгуку |
| content | VARCHAR(5000) | NULL | Текст відгуку |
| created_at | TIMESTAMPTZ(6) | NOT NULL, DEFAULT NOW() | Дата та час публікації відгуку |

### Індекси:
- Унікальний складений індекс `unique_user_review` на `(user_id, app_id)` (один користувач може залишити лише один відгук на конкретну гру)
- `idx_reviews_app_id` на `app_id` (для швидкого завантаження всіх відгуків до гри)

### Зв'язки:
- Багато-до-одного з `users`
- Багато-до-одного з `apps`
- Один-до-багатьох з `review_comments` (коментарі інших гравців під відгуком)

## Таблиця: `ReviewComments`

Призначення: Зберігає коментарі користувачів під відгуками до ігор

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| comment_id | SERIAL | PRIMARY KEY | Унікальний ідентифікатор коментаря |
| review_id | INT | FOREIGN KEY (`reviews.review_id`), NOT NULL, ON DELETE CASCADE | Ідентифікатор батьківського відгуку |
| user_id | INT | FOREIGN KEY (`users.user_id`), NOT NULL, ON DELETE CASCADE | Ідентифікатор автора коментаря |
| content | VARCHAR(1000) | NOT NULL | Текст коментаря |
| created_at | TIMESTAMPTZ(6) | NOT NULL, DEFAULT NOW() | Дата та час створення коментаря |

### Індекси:
- Первинний ключ на `comment_id`

### Зв'язки:
- Багато-до-одного з `reviews` (при видаленні відгуку всі коментарі видаляються каскадно)
- Багато-до-одного з `users`

## Таблиця: `Achievements`

Призначення: Зберігає список досягнень

Стовпці:
| Стовпець | Тип | Обмеження | Опис |
|----------|-----|-----------|------|
| achievement_id | SERIAL | PRIMARY KEY | Унікальний ідентифікатор досягнення |
| app_id | INT | FOREIGN KEY (`apps.app_id`), NOT NULL, ON DELETE CASCADE | Ідентифікатор гри, якій належить досягнення |
| name | VARCHAR(100) | NOT NULL | Назва досягнення |
| description | VARCHAR(500) | NULL | Умова отримання або опис досягнення |
| points | INT | NOT NULL, DEFAULT 10, CHECK (points > 0) | Кількість очок, що нараховується за відкриття досягнення |

### Індекси:
- Унікальний складений індекс на `(app_id, name)` (у межах однієї гри назви досягнень не повторюються)

### Зв'язки:
- Багато-до-одного з `apps`

## Рішення щодо дизайну
### 1. Чому обрано цю структуру схеми
Схема бази даних складається з 12 нормалізованих таблиць та спроєктована навколо предметної області цифрової дистрибуції відеоігор. Реалізовано розділення сутностей та зв'язків «багато-до-багатьох» через проміжні таблиці із складеними первинними ключами (`app_categories`, `user_library`, `wishlist`, `achievements`)
### 2. Досягнутий рівень нормалізації
Схема приведена до 3НФ/BCNF:
- 1НФ: усі атрибути атомарні .
- 2НФ: у таблицях зі складеними первинними ключами усі неключові атрибути залежать від усього складеного ключа цілком, а не від його частини.
- 3НФ: немає транзитвних залежностей.
- BCNF: кожен детермінант у кожній із 12 таблиць є первинним або унікальним ключем.
### 3. Зроблені компроміси
- Збереження `total_amount` у таблиці `orders`: суму замовлення можна обчислити через `SUM(price_at_purchase)` із `order_items`, проте її дублювання в `orders` прискорює вибірку історії чеків та фінансових звітів, а узгодженість гарантується виконанням створення замовлення всередині транзакції.
- Оптимістичне блокування за допомогою стовпця `version`: у таблицю `apps` додано лічильник `version`. Це дозволяє уникнути блокування рядків каталогу на рівні PostgreSQL під час редагування карток ігор адміністраторами, жертвуючи необхідністю обробляти конфлікт версій при одночасному збереженні.
- Гібридна стратегія видалення: для користувачів використано м'яке видалення (`users.deleted_at`), щоб зберегти історію замовлень та авторство відгуків; для неоплачених чернеток замовлень (`orders` зі статусом `pending` або `canceled`) застосовано фізичне каскадне видалення, щоб не засмічувати таблицю незавершеними транзакціями.
- Таблиця `orders` містить два зовнішні ключі на `users` (`user_id` — покупець, `receiver_id` — отримувач), що дозволяє купувати ігри як для власної бібліотеки, так і в подарунок іншим користувачам у межах єдиної моделі замовлень.
### 4. Стратегія індексування
Індекси створені під реальні запити (`WHERE`, `JOIN`, `ORDER BY`) з урахуванням того, що PostgreSQL автоматично індексує лише `PRIMARY KEY` та `UNIQUE`, але не зовнішні ключі:

- Індекси на зовнішні ключі: `idx_apps_publisher_id`, `idx_orders_user_id` та `idx_reviews_app_id`.
- Додаткові індекси для зворотного пошуку у складених первинних ключах: у таблицях зі складеним PK перший стовпець уже проіндексований автоматично. Щоб прискорити пошук за другим стовпцем, додано `idx_app_categories_app_id` та `idx_user_library_app_id`.
- Індекси для фільтрації, сортування та аналітики:
  * `idx_users_deleted_at` — прискорення фільтрації активних акаунтів за умовою `deleted_at IS NULL`.
  * `idx_apps_price` — швидка фільтрація за діапазоном цін та сортування каталогу ігор за вартістю.
  * `idx_orders_status_order_date` — складений індекс для фінансових звітів та аналітики.