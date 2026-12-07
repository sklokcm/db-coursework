-- CHECK-обмеження (Prisma їх не генерує, тому додаємо вручну)

ALTER TABLE "users"
    ADD CONSTRAINT "users_wallet_balance_non_negative" CHECK ("wallet_balance" >= 0),
    ADD CONSTRAINT "users_email_has_at" CHECK (position('@' in "email") > 1);

ALTER TABLE "apps"
    ADD CONSTRAINT "apps_price_non_negative" CHECK ("price" >= 0),
    ADD CONSTRAINT "apps_rating_range" CHECK ("rating" >= 0 AND "rating" <= 5),
    ADD CONSTRAINT "apps_version_positive" CHECK ("version" >= 1),
    -- DLC обов'язково має батьківську гру, а звичайна гра - ні
    ADD CONSTRAINT "apps_dlc_has_parent" CHECK (
        ("app_type" = 'dlc' AND "parent_game_id" IS NOT NULL)
        OR ("app_type" = 'game' AND "parent_game_id" IS NULL)
    );

ALTER TABLE "orders"
    ADD CONSTRAINT "orders_total_non_negative" CHECK ("total_amount" >= 0);

ALTER TABLE "order_items"
    ADD CONSTRAINT "order_items_price_non_negative" CHECK ("price_at_purchase" >= 0);

ALTER TABLE "user_library"
    ADD CONSTRAINT "user_library_playtime_non_negative" CHECK ("playtime_hours" >= 0);

-- відгук можна лишити після 2 годин у грі
ALTER TABLE "reviews"
    ADD CONSTRAINT "reviews_min_playtime" CHECK ("playtime_at_review" >= 2);

ALTER TABLE "achievements"
    ADD CONSTRAINT "achievements_points_positive" CHECK ("points" > 0);
