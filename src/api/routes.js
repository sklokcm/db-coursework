const { HttpError } = require('./http_errors');
const {
  requireObject,
  positiveInt,
  optionalInt,
  optionalDecimalString,
  optionalNumber,
  optionalBoolean,
  optionalEnum,
  requiredDate,
} = require('./http_utils');

const ORDER_STATUSES = ['pending', 'canceled', 'completed'];

function registerRoutes(router, s) {
  router.add('GET', '/health', async () => ({ status: 200, body: { status: 'ok' } }));
  router.add('GET', '/api/apps', async ({ query }) => {
    const result = await s.getCatalog({
      categoryId: query.categoryId === undefined ? undefined : positiveInt(query.categoryId, 'categoryId'),
      minPrice: optionalDecimalString(query.minPrice, 'minPrice'),
      maxPrice: optionalDecimalString(query.maxPrice, 'maxPrice'),
      limit: optionalInt(query.limit, 'limit'),
      offset: optionalInt(query.offset, 'offset'),
    });
    return { status: 200, body: result };
  });

  router.add('GET', '/api/users/:id/library', async ({ params, query }) => {
    const result = await s.getUserLibrary(positiveInt(params.id, 'id'), {
      limit: optionalInt(query.limit, 'limit'),
      offset: optionalInt(query.offset, 'offset'),
    });
    return { status: 200, body: result };
  });

  router.add('GET', '/api/users/:id/orders', async ({ params, query }) => {
    const result = await s.getUserOrders(positiveInt(params.id, 'id'), {
      status: optionalEnum(query.status, 'status', ORDER_STATUSES),
      limit: optionalInt(query.limit, 'limit'),
      offset: optionalInt(query.offset, 'offset'),
    });
    return { status: 200, body: result };
  });

  router.add('GET', '/api/apps/:id/reviews', async ({ params, query }) => {
    const result = await s.getAppReviews(positiveInt(params.id, 'id'), {
      isRecommended: optionalBoolean(query.isRecommended, 'isRecommended'),
      limit: optionalInt(query.limit, 'limit'),
      offset: optionalInt(query.offset, 'offset'),
    });
    return { status: 200, body: result };
  });

  router.add('GET', '/api/reports/top-games', async ({ query }) => {
    const result = await s.getTopGamesByCategory({
      topN: optionalInt(query.topN, 'topN'),
      minRevenue: optionalNumber(query.minRevenue, 'minRevenue'),
    });
    return { status: 200, body: { items: result } };
  });

  router.add('GET', '/api/reports/monthly-revenue', async ({ query }) => {
    const result = await s.getMonthlyRevenueByCategory({
      from: requiredDate(query.from, 'from'),
      to: requiredDate(query.to, 'to'),
      minRevenue: optionalNumber(query.minRevenue, 'minRevenue'),
    });
    return { status: 200, body: { items: result } };
  });

  router.add('POST', '/api/orders', async ({ body }) => {
    const { buyerId, receiverId, appIds, paymentMethod } = requireObject(body);
    const order = await s.createPurchase({ buyerId, receiverId, appIds, paymentMethod });
    return { status: 201, body: order };
  });

  router.add('POST', '/api/reviews', async ({ body }) => {
    const { userId, appId, isRecommended, content } = requireObject(body);
    const review = await s.createReview({ userId, appId, isRecommended, content });
    return { status: 201, body: review };
  });

  router.add('PATCH', '/api/apps/:id', async ({ params, body }) => {
    const { expectedVersion, price, is_available } = requireObject(body);
    if (price === undefined && is_available === undefined) {
      throw new HttpError(400, 'Потрібно вказати price або is_available');
    }
    const app = await s.updateAppWithOptimisticLock(positiveInt(params.id, 'id'), expectedVersion, {
      price,
      is_available,
    });
    return { status: 200, body: app };
  });

  router.add('POST', '/api/orders/:id/refund', async ({ params, body }) => {
    const { userId } = requireObject(body);
    const result = await s.refundOrder({ orderId: positiveInt(params.id, 'id'), userId });
    return { status: 200, body: result };
  });

  router.add('DELETE', '/api/orders/:id', async ({ params }) => {
    const result = await s.deleteUncompletedOrder(positiveInt(params.id, 'id'));
    return { status: 200, body: result };
  });

  router.add('DELETE', '/api/users/:id', async ({ params }) => {
    const result = await s.deactivateUser(positiveInt(params.id, 'id'));
    return { status: 200, body: result };
  });
}

module.exports = { registerRoutes };
