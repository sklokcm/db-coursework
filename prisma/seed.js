const { prisma } = require('../src/db/prisma');

async function main() {
  if ((await prisma.publisher.count()) > 0) {
    console.log('Seed пропущено: дані вже є');
    return;
  }

  const [alex, tina, max, sophie] = await Promise.all(
    [
      ['alex', 'alex@gmail.com', '12$e8Yk1O1aZ4v7K.uXq9pEteW6vU0tT9oP1u9', '250.01', '2022-01-10T11:30:00Z'],
      ['tina', 'tina@gmail.com', '12$L7eB1M0oK3y8R.qWp8rYueT5mU9yP8oR2u1', '45.58', '2018-01-14T13:45:00Z'],
      ['max', 'max@gmail.com', '12$Q4uC9P8mL2x6T.vYo1sXweR8nI4wT3kO9p3', '20.00', '2020-02-01T07:15:00Z'],
      ['sophie', 'sophie@gmail.com', '12$Y9tX2K5pB1m0W.zUi3aQweP7vO5rE1nK7m5', '0.00', '2017-02-18T16:20:00Z'],
    ].map(([username, email, password_hash, wallet_balance, created_at]) =>
      prisma.user.create({
        data: { username, email, password_hash, wallet_balance, created_at: new Date(created_at) },
      })
    )
  );

  const novas = await prisma.publisher.create({
    data: { publisher_name: 'Novas Studios', website: 'https://novas.com', support_email: 'support@novas.com' },
  });
  const irons = await prisma.publisher.create({
    data: { publisher_name: 'Irons Interactive', website: 'https://irons-games.com', support_email: 'help@irons-games.com' },
  });
  const pixerei = await prisma.publisher.create({
    data: { publisher_name: 'Pixerei Games', website: 'https://pixerei.io', support_email: 'contact@pixerei.io' },
  });

  const buntwelt = await prisma.app.create({
    data: {
      publisher_id: novas.publisher_id,
      title: 'Shadows of Buntwelt',
      app_type: 'game',
      description: 'Tactical squad-based strategy with procedural turn-based combat.',
      price: '39.99',
      release_date: new Date('2015-10-06'),
    },
  });
  const eclipse = await prisma.app.create({
    data: {
      publisher_id: irons.publisher_id,
      title: 'The Eclipse of Empires',
      app_type: 'game',
      description: 'Story-driven open-world Action RPG set in a crumbling sci-fi empire with fluid real-time combat.',
      price: '59.99',
      release_date: new Date('2023-05-19'),
    },
  });
  const forgotten = await prisma.app.create({
    data: {
      publisher_id: novas.publisher_id,
      parent_game_id: buntwelt.app_id,
      title: 'Shadows of Buntwelt: The Forgotten Lands',
      app_type: 'dlc',
      description: 'Major expansion introducing a new campaign',
      price: '14.99',
      release_date: new Date('2018-01-14'),
    },
  });
  const trench = await prisma.app.create({
    data: {
      publisher_id: pixerei.publisher_id,
      title: 'Abyssal Trench',
      app_type: 'game',
      description: 'Survival simulator challenging players to maintain hull integrity, craft gear, and explore destroyed lands.',
      price: '19.99',
      release_date: new Date('2025-08-30'),
      is_available: false, // як в кінці лаби 6
    },
  });

 const [rpg, strategy, action, survival] = await Promise.all(
    [
      ['RPG', 'Role-playing games with deep character progression and narrative choices.'],
      ['Strategy', 'Tactical and grand strategy games focused on planning and resource management.'],
      ['Action', 'Fast-paced games emphasizing reflexes, combat, and movement.'],
      ['Survival', 'Games focused on resource gathering, crafting, and staying alive in hostile worlds.'],
    ].map(([category_name, description]) =>
      prisma.category.create({ data: { category_name, description } })
    )
  );

  await prisma.appCategory.createMany({
    data: [
      { category_id: rpg.category_id, app_id: eclipse.app_id },
      { category_id: action.category_id, app_id: eclipse.app_id },
      { category_id: strategy.category_id, app_id: buntwelt.app_id },
      { category_id: strategy.category_id, app_id: forgotten.app_id },
      { category_id: survival.category_id, app_id: trench.app_id },
    ],
  });

  await prisma.wishlist.createMany({
    data: [
      { user_id: tina.user_id, app_id: buntwelt.app_id, added_date: new Date('2026-02-10T12:30:00Z') },
      { user_id: tina.user_id, app_id: forgotten.app_id, added_date: new Date('2026-02-11T08:15:00Z') },
      { user_id: max.user_id, app_id: buntwelt.app_id, added_date: new Date('2026-03-01T16:00:00Z') },
      { user_id: sophie.user_id, app_id: eclipse.app_id, added_date: new Date('2026-03-05T19:40:00Z') },
    ],
  });

  // замовлення + позиції (ціна купівлі може відрізнятись від поточної - були знижки)
  const orders = [
    { user: alex, method: 'credit_card', total: '54.98', date: '2026-02-15T10:20:00Z', items: [[buntwelt, '39.99'], [forgotten, '14.99']] },
    { user: tina, method: 'paypal', total: '49.99', date: '2026-02-20T14:50:00Z', items: [[eclipse, '49.99']] },
    { user: max, method: 'google_pay', total: '19.99', date: '2026-03-02T12:10:00Z', items: [[trench, '19.99']] },
    { user: sophie, method: 'apple_pay', total: '29.99', date: '2026-03-10T17:30:00Z', items: [[buntwelt, '29.99']] },
  ];
  for (const o of orders) {
    await prisma.order.create({
      data: {
        user_id: o.user.user_id,
        receiver_id: o.user.user_id,
        total_amount: o.total,
        payment_method: o.method,
        status: 'completed',
        order_date: new Date(o.date),
        order_items: { create: o.items.map(([app, price]) => ({ app_id: app.app_id, price_at_purchase: price })) },
      },
    });
  }

  await prisma.userLibrary.createMany({
    data: [
      { user_id: alex.user_id, app_id: buntwelt.app_id, playtime_hours: 86, added_date: new Date('2026-02-15T10:20:05Z') },
      { user_id: alex.user_id, app_id: forgotten.app_id, playtime_hours: 24, added_date: new Date('2026-02-15T10:20:05Z') },
      { user_id: tina.user_id, app_id: eclipse.app_id, playtime_hours: 142, added_date: new Date('2026-02-20T14:50:06Z') },
      { user_id: max.user_id, app_id: trench.app_id, playtime_hours: 18, added_date: new Date('2026-03-02T12:10:04Z') },
      { user_id: sophie.user_id, app_id: buntwelt.app_id, playtime_hours: 29, added_date: new Date('2026-03-10T17:30:00Z') },
    ],
  });

  const r1 = await prisma.review.create({
    data: { user_id: alex.user_id, app_id: buntwelt.app_id, is_recommended: true, playtime_at_review: 60, content: 'One of the finest turn-based strategies.', created_at: new Date('2026-02-28T19:00:00Z') },
  });
  await prisma.review.create({
    data: { user_id: alex.user_id, app_id: forgotten.app_id, is_recommended: true, playtime_at_review: 20, content: 'Great expansion!', created_at: new Date('2026-03-04T14:30:00Z') },
  });
  await prisma.review.create({
    data: { user_id: tina.user_id, app_id: eclipse.app_id, is_recommended: true, playtime_at_review: 110, content: 'Immersive worldbuilding and fluid real-time combat.', created_at: new Date('2026-03-05T15:35:00Z') },
  });
  await prisma.reviewComment.create({
    data: { review_id: r1.review_id, user_id: sophie.user_id, content: 'Fully agree!' },
  });

  await prisma.achievement.createMany({
    data: [
      { app_id: buntwelt.app_id, name: 'First Blood', description: 'Win the first battle', points: 10 },
      { app_id: buntwelt.app_id, name: 'Master Tactician', description: 'Finish the campaign on hard', points: 50 },
      { app_id: eclipse.app_id, name: 'Empire Fallen', description: 'Reach the final chapter', points: 100 },
    ],
  });

  console.log('Seed виконано');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
