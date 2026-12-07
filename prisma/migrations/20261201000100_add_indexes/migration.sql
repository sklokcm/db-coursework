-- Індекси під типові запити (фільтри, JOIN-и, звіти)

-- пошук активних/видалених користувачів (soft delete)
CREATE INDEX "idx_users_deleted_at" ON "users"("deleted_at");

-- ігри конкретного видавця (FK не індексується в Postgres автоматично)
CREATE INDEX "idx_apps_publisher_id" ON "apps"("publisher_id");

-- фільтр і сортування каталогу за ціною
CREATE INDEX "idx_apps_price" ON "apps"("price");

-- категорії певної гри (PK починається з category_id, тому потрібен окремий індекс по app_id)
CREATE INDEX "idx_app_categories_app_id" ON "app_categories"("app_id");

-- історія замовлень користувача
CREATE INDEX "idx_orders_user_id" ON "orders"("user_id");

-- звіти по продажах: фільтр за статусом і датою
CREATE INDEX "idx_orders_status_order_date" ON "orders"("status", "order_date");

-- бібліотека: хто володіє грою
CREATE INDEX "idx_user_library_app_id" ON "user_library"("app_id");

-- відгуки конкретної гри
CREATE INDEX "idx_reviews_app_id" ON "reviews"("app_id");
