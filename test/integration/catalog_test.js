const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../../src/db/prisma');
const { getCatalog } = require('../../src/repositories/catalog_repository');

describe('Простий select 1: каталог ігор', () => {
  let publisher;
  let category;
  let cheap;
  let middle;
  let expensive;
  let hidden;

  before(async () => {
    const stamp = Date.now();
    publisher = await prisma.publisher.create({
      data: { publisher_name: `CatalogPub_${stamp}`, support_email: 'catalog@pub.com' },
    });
    category = await prisma.category.create({ data: { category_name: `CatalogCat_${stamp}` } });

    const makeApp = (title, price, extra = {}) =>
      prisma.app.create({
        data: {
          publisher_id: publisher.publisher_id,
          title: `${title}_${stamp}`,
          app_type: 'game',
          price,
          release_date: new Date('2024-01-01'),
          ...extra,
        },
      });

    cheap = await makeApp('Cheap', '10.00');
    middle = await makeApp('Middle', '20.00');
    expensive = await makeApp('Expensive', '30.00');
    hidden = await makeApp('Hidden', '25.00', { is_available: false });

    await prisma.appCategory.createMany({
      data: [cheap, middle, expensive, hidden].map((a) => ({
        category_id: category.category_id,
        app_id: a.app_id,
      })),
    });
  });

  after(async () => {
    await prisma.appCategory.deleteMany({ where: { category_id: category.category_id } });
    await prisma.app.deleteMany({ where: { publisher_id: publisher.publisher_id } });
    await prisma.category.delete({ where: { category_id: category.category_id } });
    await prisma.publisher.delete({ where: { publisher_id: publisher.publisher_id } });
    await prisma.$disconnect();
  });

  it('повертає тільки доступні ігри категорії, найдорожчі першими', async () => {
    const res = await getCatalog({ categoryId: category.category_id });

    assert.deepEqual(
      res.items.map((i) => i.app_id),
      [expensive.app_id, middle.app_id, cheap.app_id]
    );
    assert.equal(res.total, 3);
    assert.equal(res.items[0].publisher.publisher_name, publisher.publisher_name);
  });

  it('фільтрує за діапазоном цін', async () => {
    const res = await getCatalog({ categoryId: category.category_id, minPrice: '15', maxPrice: '25' });

    assert.deepEqual(res.items.map((i) => i.app_id), [middle.app_id]);
    assert.equal(res.total, 1);
  });

  it('працює пагінація', async () => {
    const res = await getCatalog({ categoryId: category.category_id, limit: 1, offset: 1 });

    assert.deepEqual(res.items.map((i) => i.app_id), [middle.app_id]);
    assert.equal(res.total, 3);
  });

  it('кидає помилку, якщо мінімальна ціна більша за максимальну', async () => {
    await assert.rejects(
      () => getCatalog({ categoryId: category.category_id, minPrice: '50', maxPrice: '10' }),
      /Мінімальна ціна більша/
    );
  });

  it('кидає помилку при некоректному limit', async () => {
    await assert.rejects(() => getCatalog({ limit: 0 }), /limit/);
  });
});
