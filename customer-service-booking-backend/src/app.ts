import express, { Router } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';

import { env } from './config/env';
import { prisma } from './config/prisma';
import auth from './modules/auth/routes';
import bookings from './modules/bookings/routes';
import cart from './modules/cart/routes';
import orders from './modules/orders/routes';
import payments from './modules/payments/routes';
import profile from './modules/profile/routes';
import services from './modules/services/routes';
import openapi from './openapi';
import { notFound, errorHandler } from './middleware/errors';

const SERVICE_NAME = 'customer-service-booking-api';

/** API routers by mount path. Exported so tests can check them against the OpenAPI spec. */
export const routes: Record<string, Router> = {
  '/api/auth': auth,
  '/api/services': services,
  '/api/bookings': bookings,
  '/api/cart': cart,
  '/api/payments': payments,
  '/api/orders': orders,
  '/api/profile': profile,
};

const app = express();

app.disable('x-powered-by');
if (env.TRUST_PROXY > 0) {
  app.set('trust proxy', env.TRUST_PROXY);
}
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json({ limit: '1mb' }));
if (env.NODE_ENV !== 'test') {
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

const rateLimitMessage = { message: 'Too many requests, please try again later' };
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: rateLimitMessage,
  }),
);
// Tighter limit on credential endpoints to slow down password guessing.
// Successful logins/registrations don't count against it.
app.use(
  '/api/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: rateLimitMessage,
  }),
);

/** Liveness: the process is up. Doesn't touch the database. */
app.get(['/health', '/api/health'], (_req, res) => {
  res.json({ status: 'ok', service: SERVICE_NAME });
});

/** Readiness: the process can reach the database. */
app.get(['/health/ready', '/api/health/ready'], (_req, res) => {
  prisma.$queryRaw`SELECT 1`
    .then(() => res.json({ status: 'ok', service: SERVICE_NAME, database: 'up' }))
    .catch((error: unknown) => {
      console.error('Readiness check failed', error);
      res.status(503).json({ status: 'unavailable', service: SERVICE_NAME, database: 'down' });
    });
});

app.get('/openapi.json', (_req, res) => res.json(openapi));
app.use(
  '/docs',
  swaggerUi.serve,
  swaggerUi.setup(openapi, {
    customSiteTitle: 'Customer Service Booking API',
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      tryItOutEnabled: true,
    },
  }),
);

for (const [path, router] of Object.entries(routes)) {
  app.use(path, router);
}

app.use(notFound);
app.use(errorHandler);

export default app;
