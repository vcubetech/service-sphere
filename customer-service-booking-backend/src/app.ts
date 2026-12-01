import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';

import { env } from './config/env';
import auth from './modules/auth/routes';
import bookings from './modules/bookings/routes';
import cart from './modules/cart/routes';
import orders from './modules/orders/routes';
import payments from './modules/payments/routes';
import profile from './modules/profile/routes';
import services from './modules/services/routes';
import openapi from './openapi';
import { notFound, errorHandler } from './middleware/errors';

const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN }));
app.use(express.json({ limit: '1mb' }));
if (env.NODE_ENV !== 'test') {
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
  }),
);

app.get(['/health', '/api/health'], (_req, res) => {
  res.json({ status: 'ok', service: 'customer-service-booking-api' });
});
app.get('/openapi.json', (_req, res) => res.json(openapi));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));

const routes = {
  '/api/auth': auth,
  '/api/services': services,
  '/api/bookings': bookings,
  '/api/cart': cart,
  '/api/payments': payments,
  '/api/orders': orders,
  '/api/profile': profile,
};
for (const [path, router] of Object.entries(routes)) {
  app.use(path, router);
}

app.use(notFound);
app.use(errorHandler);

export default app;
