const http = require('node:http');
const { createRouter } = require('./router');
const { registerRoutes } = require('./routes');
const { HttpError, toHttpError } = require('./http_errors');
const { readJsonBody, sendJson } = require('./http_utils');

function loadServices() {
  return {
    getCatalog: require('../repositories/catalog_repository').getCatalog,
    getUserLibrary: require('../repositories/user_library_repository').getUserLibrary,
    getUserOrders: require('../repositories/user_orders_repository').getUserOrders,
    getAppReviews: require('../repositories/app_reviews_repository').getAppReviews,
    getTopGamesByCategory: require('../repositories/top_games_repository').getTopGamesByCategory,
    getMonthlyRevenueByCategory: require('../repositories/monthly_revenue_repository')
      .getMonthlyRevenueByCategory,
    createPurchase: require('../services/purchase_service').createPurchase,
    createReview: require('../services/review_service').createReview,
    updateAppWithOptimisticLock: require('../services/app_update_service').updateAppWithOptimisticLock,
    refundOrder: require('../services/order_refund_service').refundOrder,
    deleteUncompletedOrder: require('../services/order_delete_service').deleteUncompletedOrder,
    deactivateUser: require('../services/user_deactivate_service').deactivateUser,
  };
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const METHODS_WITH_BODY = ['POST', 'PATCH', 'PUT'];

function createRequestHandler({ services, logger = console } = {}) {
  const router = createRouter();
  registerRoutes(router, services || loadServices());

  return async function handleRequest(req, res) {
    const startedAt = Date.now();
    let status = 500;

    try {
      if (req.method === 'OPTIONS') {
        status = 204;
        res.writeHead(204, CORS_HEADERS);
        res.end();
        return;
      }

      const url = new URL(req.url, 'http://localhost');
      const matched = router.match(req.method, url.pathname);

      if (matched === null) {
        throw new HttpError(404, `Маршрут ${req.method} ${url.pathname} не знайдено`);
      }
      if (matched.allowed) {
        status = 405;
        sendJson(
          res,
          405,
          { error: { status: 405, message: 'Метод не підтримується для цього маршруту' } },
          { ...CORS_HEADERS, Allow: matched.allowed.join(', ') }
        );
        return;
      }

      const query = Object.fromEntries(url.searchParams);
      const body = METHODS_WITH_BODY.includes(req.method) ? await readJsonBody(req) : undefined;

      const result = await matched.handler({ params: matched.params, query, body });
      status = result.status;
      sendJson(res, result.status, result.body, CORS_HEADERS);
    } catch (e) {
      const httpError = toHttpError(e);
      status = httpError.status;
      if (status >= 500) logger.error(e);
      sendJson(res, status, { error: { status, message: httpError.message } }, CORS_HEADERS);
    } finally {
      logger.log(`${req.method} ${req.url} -> ${status} (${Date.now() - startedAt} мс)`);
    }
  };
}

function createServer(options) {
  return http.createServer(createRequestHandler(options));
}

module.exports = { createServer, createRequestHandler, loadServices };
