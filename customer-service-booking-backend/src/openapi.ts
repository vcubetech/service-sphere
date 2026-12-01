const bearer = [{ bearerAuth: [] }];

const uuidPath = (name: string, description: string) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'string', format: 'uuid' },
});

const query = (name: string, schema: object, description?: string) => ({
  name,
  in: 'query',
  required: false,
  description,
  schema,
});

const pageParams = [
  query('page', { type: 'integer', minimum: 1, default: 1 }),
  query('limit', { type: 'integer', minimum: 1, maximum: 100, default: 20 }),
];

const json = (schema: object, example?: object) => ({
  content: { 'application/json': { schema, ...(example && { example }) } },
});

const ok = (description: string) => ({ description });

export default {
  openapi: '3.0.3',
  info: {
    title: 'Customer Service Booking API',
    version: '1.0.0',
    description:
      'Customer registration, service catalog, bookings with document upload, cart, payments, order history and profile.\n\n' +
      'Log in with `POST /api/auth/login` and click **Authorize** to paste the token.',
  },
  servers: [{ url: '/' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  tags: [
    { name: 'Auth' },
    { name: 'Services' },
    { name: 'Bookings' },
    { name: 'Cart' },
    { name: 'Payments' },
    { name: 'Orders' },
    { name: 'Profile' },
  ],
  paths: {
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: '1. Customer Register',
        requestBody: {
          required: true,
          ...json(
            {
              type: 'object',
              required: ['name', 'email', 'password'],
              properties: {
                name: { type: 'string' },
                email: { type: 'string', format: 'email' },
                phone: { type: 'string' },
                password: { type: 'string', minLength: 8 },
                address: { type: 'string' },
                city: { type: 'string' },
                state: { type: 'string' },
                pincode: { type: 'string' },
              },
            },
            {
              name: 'Ravi Kumar',
              email: 'ravi@example.com',
              phone: '9876543210',
              password: 'Secret@123',
              city: 'Chennai',
            },
          ),
        },
        responses: { 201: ok('Registered; returns token and customer'), 409: ok('Email or phone already registered') },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: '1. Customer Login',
        requestBody: {
          required: true,
          ...json(
            {
              type: 'object',
              required: ['email', 'password'],
              properties: {
                email: { type: 'string', format: 'email' },
                password: { type: 'string' },
              },
            },
            { email: 'customer@demo.com', password: 'Demo@12345' },
          ),
        },
        responses: { 200: ok('Returns JWT token'), 401: ok('Invalid credentials') },
      },
    },
    '/api/services': {
      get: {
        tags: ['Services'],
        summary: '2. Get Services',
        parameters: [
          query('search', { type: 'string' }, 'Matches name or description'),
          query('category', { type: 'string' }, 'e.g. Tax Filing, GST, Accounting'),
          query('city', { type: 'string' }, "Provider's city"),
          query('providerId', { type: 'string', format: 'uuid' }),
          ...pageParams,
        ],
        responses: { 200: ok('Paginated list of services with provider') },
      },
    },
    '/api/services/providers': {
      get: {
        tags: ['Services'],
        summary: '2. Get Service Providers',
        parameters: [query('city', { type: 'string' }), ...pageParams],
        responses: { 200: ok('Paginated list of providers with their services') },
      },
    },
    '/api/bookings': {
      post: {
        tags: ['Bookings'],
        summary: '3. Create Service Booking (adds to cart)',
        description:
          'Send as multipart/form-data to attach up to 5 PDF/JPEG/PNG files (5 MB each) in `documents`, or as JSON without files.',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['serviceId'],
                properties: {
                  serviceId: { type: 'string', format: 'uuid' },
                  scheduledAt: { type: 'string', format: 'date-time' },
                  address: { type: 'string' },
                  notes: { type: 'string' },
                  documents: {
                    type: 'array',
                    items: { type: 'string', format: 'binary' },
                  },
                },
              },
            },
            'application/json': {
              schema: {
                type: 'object',
                required: ['serviceId'],
                properties: {
                  serviceId: { type: 'string', format: 'uuid' },
                  scheduledAt: { type: 'string', format: 'date-time' },
                  address: { type: 'string' },
                  notes: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 201: ok('Booking created with status IN_CART'), 404: ok('Service not found') },
      },
    },
    '/api/bookings/{bookingId}': {
      get: {
        tags: ['Bookings'],
        summary: 'Get a booking',
        security: bearer,
        parameters: [uuidPath('bookingId', 'Booking id')],
        responses: { 200: ok('Booking with documents and payment'), 404: ok('Not found') },
      },
    },
    '/api/cart': {
      get: {
        tags: ['Cart'],
        summary: '4. Get Service Cart',
        security: bearer,
        responses: { 200: ok('Unpaid bookings with subtotal, tax and total') },
      },
    },
    '/api/cart/{bookingId}': {
      delete: {
        tags: ['Cart'],
        summary: '5. Delete Cart Booking',
        security: bearer,
        parameters: [uuidPath('bookingId', 'Booking id')],
        responses: {
          200: ok('Removed'),
          404: ok('Not found'),
          409: ok('Booking already paid'),
        },
      },
    },
    '/api/payments/{bookingId}': {
      get: {
        tags: ['Payments'],
        summary: '6. Get Payment Details',
        security: bearer,
        parameters: [uuidPath('bookingId', 'Booking id')],
        responses: { 200: ok('Price breakdown and payment record, if any'), 404: ok('Not found') },
      },
    },
    '/api/payments': {
      post: {
        tags: ['Payments'],
        summary: '7. Post Payment',
        description: 'Simulated: no payment gateway is connected.',
        security: bearer,
        requestBody: {
          required: true,
          ...json(
            {
              type: 'object',
              required: ['bookingId', 'method'],
              properties: {
                bookingId: { type: 'string', format: 'uuid' },
                method: {
                  type: 'string',
                  enum: ['UPI', 'CARD', 'NET_BANKING', 'WALLET', 'CASH'],
                },
                transactionRef: { type: 'string' },
              },
            },
            {
              bookingId: '00000000-0000-0000-0000-000000000000',
              method: 'UPI',
              transactionRef: 'UPI-REF-123456',
            },
          ),
        },
        responses: {
          201: ok('Payment recorded; booking CONFIRMED'),
          404: ok('Booking not found'),
          409: ok('Booking not awaiting payment'),
        },
      },
    },
    '/api/orders': {
      get: {
        tags: ['Orders'],
        summary: '8. Order History',
        security: bearer,
        parameters: [
          query('status', {
            type: 'string',
            enum: ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
          }),
          ...pageParams,
        ],
        responses: { 200: ok('Paginated paid/processed bookings') },
      },
    },
    '/api/profile': {
      get: {
        tags: ['Profile'],
        summary: '9. Get Customer Profile',
        security: bearer,
        responses: { 200: ok('Customer profile') },
      },
      put: {
        tags: ['Profile'],
        summary: '10. Update Customer Profile',
        security: bearer,
        requestBody: {
          required: true,
          ...json(
            {
              type: 'object',
              properties: {
                name: { type: 'string' },
                phone: { type: 'string', nullable: true },
                address: { type: 'string', nullable: true },
                city: { type: 'string', nullable: true },
                state: { type: 'string', nullable: true },
                pincode: { type: 'string', nullable: true },
                panNumber: { type: 'string', nullable: true },
              },
            },
            { address: '12 Anna Salai', city: 'Chennai', pincode: '600002' },
          ),
        },
        responses: { 200: ok('Updated profile'), 400: ok('Validation failed') },
      },
    },
  },
};
