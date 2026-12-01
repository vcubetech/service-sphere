/**
 * OpenAPI 3.0 description of the API, served at /openapi.json and rendered by
 * Swagger UI at /docs. `test/openapi.test.ts` fails if a route is added to or
 * removed from the routers without updating `paths` here.
 */

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type Schema = Record<string, unknown>;

const ref = (name: string): Schema => ({ $ref: `#/components/schemas/${name}` });
const response = (name: string): Schema => ({ $ref: `#/components/responses/${name}` });
const nullable = (name: string): Schema => ({ nullable: true, allOf: [ref(name)] });
const arrayOf = (schema: Schema): Schema => ({ type: 'array', items: schema });

const bearer = [{ bearerAuth: [] }];

const uuidPath = (name: string, description: string) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'string', format: 'uuid' },
});

const query = (name: string, schema: Schema, description?: string) => ({
  name,
  in: 'query',
  required: false,
  ...(description && { description }),
  schema,
});

const pageParams = [
  query('page', { type: 'integer', minimum: 1, default: 1 }, 'Page number, starting at 1'),
  query('limit', { type: 'integer', minimum: 1, maximum: 100, default: 20 }, 'Items per page'),
];

const jsonContent = (schema: Schema, example?: unknown) => ({
  content: {
    'application/json': { schema, ...(example !== undefined && { example }) },
  },
});

const jsonResponse = (description: string, schema: Schema, example?: unknown) => ({
  description,
  ...jsonContent(schema, example),
});

const messageWith = (properties: Record<string, Schema>, required: string[]): Schema => ({
  type: 'object',
  required: ['message', ...required],
  properties: { message: { type: 'string' }, ...properties },
});

/** Error responses every authenticated endpoint can return. */
const authErrors = {
  401: response('Unauthorized'),
  403: response('Forbidden'),
  429: response('TooManyRequests'),
};

// Decimal columns are serialised by Prisma as strings to avoid float rounding.
const money = (example: string): Schema => ({
  type: 'string',
  pattern: '^-?\\d+(\\.\\d+)?$',
  description: 'Decimal amount in INR, as a string',
  example,
});

const phone = { type: 'string', pattern: '^\\+?[0-9]{7,15}$', example: '9876543210' };
const pincode = { type: 'string', pattern: '^[0-9]{6}$', example: '600001' };
const pan = { type: 'string', pattern: '^[A-Z]{5}[0-9]{4}[A-Z]$', example: 'ABCDE1234F' };
const timestamp = { type: 'string', format: 'date-time' };
const uuid = { type: 'string', format: 'uuid' };

const SAMPLE_ID = '3fa85f64-5717-4562-b3fc-2c963f66afa6';

// ---------------------------------------------------------------------------
// Reusable schemas
// ---------------------------------------------------------------------------

const schemas: Record<string, Schema> = {
  Error: {
    type: 'object',
    required: ['message'],
    properties: { message: { type: 'string' } },
    example: { message: 'Booking not found' },
  },
  ValidationError: {
    type: 'object',
    required: ['message', 'issues'],
    properties: {
      message: { type: 'string', example: 'Request validation failed' },
      issues: arrayOf({
        type: 'object',
        required: ['code', 'path', 'message'],
        properties: {
          code: { type: 'string', example: 'invalid_string' },
          path: arrayOf({ oneOf: [{ type: 'string' }, { type: 'integer' }] }),
          message: { type: 'string', example: 'Invalid email' },
        },
      }),
    },
  },
  PageMeta: {
    type: 'object',
    required: ['page', 'limit', 'total', 'totalPages'],
    properties: {
      page: { type: 'integer', example: 1 },
      limit: { type: 'integer', example: 20 },
      total: { type: 'integer', example: 42 },
      totalPages: { type: 'integer', example: 3 },
    },
  },
  BookingStatus: {
    type: 'string',
    enum: ['IN_CART', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
    description: 'IN_CART = booked but not paid. Paying moves it to CONFIRMED.',
  },
  PaymentMethod: {
    type: 'string',
    enum: ['UPI', 'CARD', 'NET_BANKING', 'WALLET', 'CASH'],
  },
  PaymentStatus: {
    type: 'string',
    enum: ['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'],
  },

  CustomerSummary: {
    type: 'object',
    required: ['id', 'name', 'email'],
    properties: {
      id: uuid,
      name: { type: 'string', example: 'Demo Customer' },
      email: { type: 'string', format: 'email', example: 'customer@demo.com' },
    },
  },
  CustomerProfile: {
    type: 'object',
    required: ['id', 'name', 'email', 'createdAt', 'updatedAt'],
    properties: {
      id: uuid,
      name: { type: 'string', example: 'Ravi Kumar' },
      email: { type: 'string', format: 'email', example: 'ravi@example.com' },
      phone: { ...phone, nullable: true },
      address: { type: 'string', nullable: true, example: '12 Anna Salai' },
      city: { type: 'string', nullable: true, example: 'Chennai' },
      state: { type: 'string', nullable: true, example: 'Tamil Nadu' },
      pincode: { ...pincode, nullable: true },
      panNumber: { ...pan, nullable: true },
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  },
  CustomerProfileWithStats: {
    allOf: [
      ref('CustomerProfile'),
      {
        type: 'object',
        required: ['_count'],
        properties: {
          _count: {
            type: 'object',
            required: ['bookings'],
            properties: { bookings: { type: 'integer', example: 3 } },
          },
        },
      },
    ],
  },
  AuthToken: {
    type: 'string',
    description: 'JWT access token. Send as `Authorization: Bearer <token>`.',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  },

  ProviderSummary: {
    type: 'object',
    required: ['id', 'name', 'rating'],
    properties: {
      id: uuid,
      name: { type: 'string', example: 'Sharma & Associates' },
      city: { type: 'string', nullable: true, example: 'Chennai' },
      rating: money('4.6'),
      phone: { type: 'string', nullable: true, example: '9000000001' },
    },
  },
  Service: {
    type: 'object',
    required: ['id', 'name', 'category', 'price', 'provider'],
    properties: {
      id: uuid,
      name: { type: 'string', example: 'ITR Filing - Salaried' },
      category: { type: 'string', example: 'Tax Filing' },
      description: { type: 'string', nullable: true },
      price: money('999'),
      durationMinutes: { type: 'integer', nullable: true, example: 60 },
      provider: ref('ProviderSummary'),
    },
  },
  ProviderService: {
    type: 'object',
    required: ['id', 'name', 'category', 'price'],
    properties: {
      id: uuid,
      name: { type: 'string', example: 'GST Registration' },
      category: { type: 'string', example: 'GST' },
      price: money('1999'),
      durationMinutes: { type: 'integer', nullable: true, example: 90 },
    },
  },
  Provider: {
    type: 'object',
    required: ['id', 'name', 'rating', 'services'],
    properties: {
      id: uuid,
      name: { type: 'string', example: 'QuickBooks Tax Hub' },
      description: { type: 'string', nullable: true },
      city: { type: 'string', nullable: true, example: 'Bengaluru' },
      rating: money('4.3'),
      phone: { type: 'string', nullable: true },
      email: { type: 'string', nullable: true },
      services: arrayOf(ref('ProviderService')),
    },
  },

  BookingDocument: {
    type: 'object',
    required: ['id', 'originalName', 'mimeType', 'size', 'createdAt'],
    properties: {
      id: uuid,
      originalName: { type: 'string', example: 'form16.pdf' },
      mimeType: {
        type: 'string',
        enum: ['application/pdf', 'image/jpeg', 'image/png'],
      },
      size: { type: 'integer', description: 'Bytes', example: 204800 },
      createdAt: timestamp,
    },
  },
  Booking: {
    type: 'object',
    required: ['id', 'status', 'amount', 'createdAt', 'updatedAt', 'service', 'documents'],
    properties: {
      id: uuid,
      status: ref('BookingStatus'),
      amount: {
        ...money('999'),
        description: 'Service price when booked (before tax). Later price changes do not affect it.',
      },
      scheduledAt: { ...timestamp, nullable: true },
      address: { type: 'string', nullable: true },
      notes: { type: 'string', nullable: true },
      createdAt: timestamp,
      updatedAt: timestamp,
      service: ref('Service'),
      documents: arrayOf(ref('BookingDocument')),
    },
  },
  BookingWithPayment: {
    allOf: [
      ref('Booking'),
      {
        type: 'object',
        required: ['payment'],
        properties: { payment: nullable('Payment') },
      },
    ],
  },
  Payment: {
    type: 'object',
    required: ['id', 'amount', 'taxAmount', 'totalAmount', 'method', 'status', 'createdAt'],
    properties: {
      id: uuid,
      amount: money('999'),
      taxAmount: money('179.82'),
      totalAmount: money('1178.82'),
      method: ref('PaymentMethod'),
      status: ref('PaymentStatus'),
      transactionRef: { type: 'string', nullable: true, example: 'UPI-REF-123456' },
      paidAt: { ...timestamp, nullable: true },
      createdAt: timestamp,
    },
  },
  PriceBreakdown: {
    type: 'object',
    required: ['subtotal', 'taxAmount', 'total'],
    properties: {
      subtotal: money('999.00'),
      taxRate: {
        type: 'number',
        description: 'Tax rate as a fraction. Omitted when the amounts come from a recorded payment.',
        example: 0.18,
      },
      taxAmount: money('179.82'),
      total: money('1178.82'),
    },
  },
};

// ---------------------------------------------------------------------------
// Reusable responses
// ---------------------------------------------------------------------------

const errorExample = (message: string) => ({ message });

const responses: Record<string, Schema> = {
  BadRequest: {
    description: 'Invalid input',
    content: {
      'application/json': {
        schema: { oneOf: [ref('ValidationError'), ref('Error')] },
      },
    },
  },
  Unauthorized: jsonResponse(
    'Missing, invalid or expired Bearer token',
    ref('Error'),
    errorExample('Authentication required'),
  ),
  Forbidden: jsonResponse('Customer account is disabled', ref('Error'), errorExample('Account disabled')),
  NotFound: jsonResponse('Resource not found', ref('Error'), errorExample('Booking not found')),
  Conflict: jsonResponse('Conflicts with the current state', ref('Error')),
  TooManyRequests: jsonResponse(
    'Rate limit exceeded. See the `RateLimit` header for when to retry.',
    ref('Error'),
    errorExample('Too many requests, please try again later'),
  ),
};

// ---------------------------------------------------------------------------
// Request bodies
// ---------------------------------------------------------------------------

const bookingFields = {
  serviceId: uuid,
  scheduledAt: { ...timestamp, description: 'Must be in the future', example: '2027-01-15T10:00:00Z' },
  address: { type: 'string', minLength: 5, maxLength: 500, example: '12 Anna Salai, Chennai' },
  notes: { type: 'string', maxLength: 1000, example: 'Please review Form 16' },
};

// ---------------------------------------------------------------------------
// Spec
// ---------------------------------------------------------------------------

export default {
  openapi: '3.0.3',
  info: {
    title: 'Customer Service Booking API',
    version: '1.0.0',
    description: [
      'Customer registration, service catalog, bookings with document upload, cart, payments, order history and profile.',
      '',
      '**Getting started**',
      '1. `POST /api/auth/login` (demo: `customer@demo.com` / `Demo@12345`) and copy the `token`.',
      '2. Click **Authorize** and paste the token.',
      '3. `GET /api/services` → `POST /api/bookings` → `GET /api/cart` → `POST /api/payments` → `GET /api/orders`.',
      '',
      'Money values are decimal **strings** (e.g. `"1178.82"`). Errors are `{ "message": string }`; validation errors add `issues`.',
      '',
      'Rate limits: 300 requests / 15 min per IP on `/api`, and 10 failed attempts / 15 min on `/api/auth`.',
    ].join('\n'),
  },
  servers: [{ url: '/', description: 'This server' }],
  tags: [
    { name: 'Auth', description: 'Registration and login' },
    { name: 'Services', description: 'Public service catalog' },
    { name: 'Bookings', description: 'Create bookings and access their documents' },
    { name: 'Cart', description: 'Unpaid (IN_CART) bookings' },
    { name: 'Payments', description: 'Price breakdown and (simulated) payment' },
    { name: 'Orders', description: 'Bookings that have left the cart' },
    { name: 'Profile', description: "The logged-in customer's profile" },
    { name: 'Health', description: 'Liveness and readiness probes' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas,
    responses,
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        operationId: 'health',
        summary: 'Liveness check',
        responses: {
          200: jsonResponse('Process is running', {
            type: 'object',
            properties: { status: { type: 'string', example: 'ok' }, service: { type: 'string' } },
          }),
        },
      },
    },
    '/health/ready': {
      get: {
        tags: ['Health'],
        operationId: 'readiness',
        summary: 'Readiness check (database reachable)',
        responses: {
          200: jsonResponse('Database reachable', {
            type: 'object',
            properties: {
              status: { type: 'string', example: 'ok' },
              service: { type: 'string' },
              database: { type: 'string', example: 'up' },
            },
          }),
          503: jsonResponse('Database unreachable', {
            type: 'object',
            properties: {
              status: { type: 'string', example: 'unavailable' },
              service: { type: 'string' },
              database: { type: 'string', example: 'down' },
            },
          }),
        },
      },
    },

    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        operationId: 'register',
        summary: '1. Customer Register',
        description: 'Creates a customer account and returns a token so the customer is logged in straight away.',
        requestBody: {
          required: true,
          ...jsonContent(
            {
              type: 'object',
              required: ['name', 'email', 'password'],
              properties: {
                name: { type: 'string', minLength: 2, maxLength: 100 },
                email: { type: 'string', format: 'email', description: 'Stored lower-case' },
                phone,
                password: { type: 'string', format: 'password', minLength: 8, maxLength: 128 },
                address: { type: 'string', maxLength: 500 },
                city: { type: 'string', maxLength: 100 },
                state: { type: 'string', maxLength: 100 },
                pincode,
              },
            },
            {
              name: 'Ravi Kumar',
              email: 'ravi@example.com',
              phone: '9876543210',
              password: 'Secret@123',
              city: 'Chennai',
              state: 'Tamil Nadu',
              pincode: '600001',
            },
          ),
        },
        responses: {
          201: jsonResponse(
            'Registered',
            messageWith({ token: ref('AuthToken'), customer: ref('CustomerProfile') }, ['token', 'customer']),
          ),
          400: response('BadRequest'),
          409: jsonResponse(
            'Email or phone already registered',
            ref('Error'),
            errorExample('A record with that value already exists'),
          ),
          429: response('TooManyRequests'),
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        operationId: 'login',
        summary: '1. Customer Login',
        requestBody: {
          required: true,
          ...jsonContent(
            {
              type: 'object',
              required: ['email', 'password'],
              properties: {
                email: { type: 'string', format: 'email' },
                password: { type: 'string', format: 'password' },
              },
            },
            { email: 'customer@demo.com', password: 'Demo@12345' },
          ),
        },
        responses: {
          200: jsonResponse('Logged in', {
            type: 'object',
            required: ['token', 'customer'],
            properties: { token: ref('AuthToken'), customer: ref('CustomerSummary') },
          }),
          400: response('BadRequest'),
          401: jsonResponse('Wrong email or password', ref('Error'), errorExample('Invalid credentials')),
          403: response('Forbidden'),
          429: response('TooManyRequests'),
        },
      },
    },

    '/api/services': {
      get: {
        tags: ['Services'],
        operationId: 'listServices',
        summary: '2. Get Services',
        description: 'Active services from active providers, ordered by category then name.',
        parameters: [
          query('search', { type: 'string', maxLength: 100 }, 'Case-insensitive match on name or description'),
          query('category', { type: 'string', maxLength: 100 }, 'Exact category, case-insensitive (e.g. Tax Filing, GST, Accounting)'),
          query('city', { type: 'string', maxLength: 100 }, "Provider's city, case-insensitive"),
          query('providerId', uuid),
          ...pageParams,
        ],
        responses: {
          200: jsonResponse('Page of services', {
            type: 'object',
            required: ['data', 'meta'],
            properties: { data: arrayOf(ref('Service')), meta: ref('PageMeta') },
          }),
          400: response('BadRequest'),
          429: response('TooManyRequests'),
        },
      },
    },
    '/api/services/providers': {
      get: {
        tags: ['Services'],
        operationId: 'listProviders',
        summary: '2. Get Service Providers',
        description: 'Active providers with their active services, highest rated first.',
        parameters: [query('city', { type: 'string', maxLength: 100 }, 'Case-insensitive'), ...pageParams],
        responses: {
          200: jsonResponse('Page of providers', {
            type: 'object',
            required: ['data', 'meta'],
            properties: { data: arrayOf(ref('Provider')), meta: ref('PageMeta') },
          }),
          400: response('BadRequest'),
          429: response('TooManyRequests'),
        },
      },
    },

    '/api/bookings': {
      post: {
        tags: ['Bookings'],
        operationId: 'createBooking',
        summary: '3. Create Service Booking (adds to cart)',
        description:
          'Creates a booking with status `IN_CART` at the current service price.\n\n' +
          'Send as `multipart/form-data` to attach up to 5 PDF/JPEG/PNG files (5 MB each) in `documents`, ' +
          'or as JSON without files. File contents are checked, not just the declared type.',
        security: bearer,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['serviceId'],
                properties: {
                  ...bookingFields,
                  documents: {
                    type: 'array',
                    maxItems: 5,
                    items: { type: 'string', format: 'binary' },
                  },
                },
              },
              encoding: { documents: { contentType: 'application/pdf, image/jpeg, image/png' } },
            },
            'application/json': {
              schema: { type: 'object', required: ['serviceId'], properties: bookingFields },
            },
          },
        },
        responses: {
          201: jsonResponse('Booking created', messageWith({ booking: ref('Booking') }, ['booking'])),
          400: response('BadRequest'),
          ...authErrors,
          404: jsonResponse('Service not found or unavailable', ref('Error')),
          413: jsonResponse('A file is larger than 5 MB', ref('Error')),
        },
      },
    },
    '/api/bookings/{bookingId}': {
      get: {
        tags: ['Bookings'],
        operationId: 'getBooking',
        summary: 'Get a booking',
        description: "One of the logged-in customer's bookings, with documents and payment.",
        security: bearer,
        parameters: [uuidPath('bookingId', 'Booking id')],
        responses: {
          200: jsonResponse('Booking', ref('BookingWithPayment')),
          400: response('BadRequest'),
          ...authErrors,
          404: response('NotFound'),
        },
      },
    },
    '/api/bookings/{bookingId}/documents/{documentId}': {
      get: {
        tags: ['Bookings'],
        operationId: 'downloadBookingDocument',
        summary: 'Download a booking document',
        description: 'Returns the file as an attachment with its original file name.',
        security: bearer,
        parameters: [uuidPath('bookingId', 'Booking id'), uuidPath('documentId', 'Document id')],
        responses: {
          200: {
            description: 'The file',
            content: {
              'application/pdf': { schema: { type: 'string', format: 'binary' } },
              'image/jpeg': { schema: { type: 'string', format: 'binary' } },
              'image/png': { schema: { type: 'string', format: 'binary' } },
            },
          },
          400: response('BadRequest'),
          ...authErrors,
          404: response('NotFound'),
        },
      },
    },

    '/api/cart': {
      get: {
        tags: ['Cart'],
        operationId: 'getCart',
        summary: '4. Get Service Cart',
        description: 'Unpaid bookings, newest first, with subtotal, tax and total.',
        security: bearer,
        responses: {
          200: jsonResponse('Cart', {
            type: 'object',
            required: ['items', 'count', 'summary'],
            properties: {
              items: arrayOf(ref('Booking')),
              count: { type: 'integer', example: 2 },
              summary: ref('PriceBreakdown'),
            },
          }),
          ...authErrors,
        },
      },
    },
    '/api/cart/{bookingId}': {
      delete: {
        tags: ['Cart'],
        operationId: 'removeCartBooking',
        summary: '5. Delete Cart Booking',
        description: 'Deletes an `IN_CART` booking and its uploaded documents.',
        security: bearer,
        parameters: [uuidPath('bookingId', 'Booking id')],
        responses: {
          200: jsonResponse(
            'Removed',
            messageWith({ bookingId: uuid }, ['bookingId']),
            { message: 'Booking removed from cart', bookingId: SAMPLE_ID },
          ),
          400: response('BadRequest'),
          ...authErrors,
          404: response('NotFound'),
          409: jsonResponse(
            'Booking is no longer in the cart (already paid)',
            ref('Error'),
            errorExample('Only bookings in the cart can be removed'),
          ),
        },
      },
    },

    '/api/payments/{bookingId}': {
      get: {
        tags: ['Payments'],
        operationId: 'getPaymentDetails',
        summary: '6. Get Payment Details',
        description:
          'Amount breakdown for a booking. Uses the recorded payment if there is one; otherwise quotes the current tax rate.',
        security: bearer,
        parameters: [uuidPath('bookingId', 'Booking id')],
        responses: {
          200: jsonResponse('Payment details', {
            type: 'object',
            required: ['booking', 'breakdown', 'payment', 'isPayable'],
            properties: {
              booking: {
                type: 'object',
                required: ['id', 'status', 'service'],
                properties: {
                  id: uuid,
                  status: ref('BookingStatus'),
                  scheduledAt: { ...timestamp, nullable: true },
                  service: ref('Service'),
                },
              },
              breakdown: ref('PriceBreakdown'),
              payment: nullable('Payment'),
              isPayable: { type: 'boolean', description: 'True while the booking is IN_CART' },
            },
          }),
          400: response('BadRequest'),
          ...authErrors,
          404: response('NotFound'),
        },
      },
    },
    '/api/payments': {
      post: {
        tags: ['Payments'],
        operationId: 'createPayment',
        summary: '7. Post Payment',
        description:
          'Records a successful payment and moves the booking to `CONFIRMED`.\n\n' +
          '**Simulated:** no payment gateway is connected yet.',
        security: bearer,
        requestBody: {
          required: true,
          ...jsonContent(
            {
              type: 'object',
              required: ['bookingId', 'method'],
              properties: {
                bookingId: uuid,
                method: ref('PaymentMethod'),
                transactionRef: { type: 'string', maxLength: 100 },
              },
            },
            { bookingId: SAMPLE_ID, method: 'UPI', transactionRef: 'UPI-REF-123456' },
          ),
        },
        responses: {
          201: jsonResponse(
            'Payment recorded; booking confirmed',
            messageWith({ bookingId: uuid, payment: ref('Payment') }, ['bookingId', 'payment']),
          ),
          400: response('BadRequest'),
          ...authErrors,
          404: response('NotFound'),
          409: jsonResponse(
            'Booking is not awaiting payment',
            ref('Error'),
            errorExample('Booking is not awaiting payment'),
          ),
        },
      },
    },

    '/api/orders': {
      get: {
        tags: ['Orders'],
        operationId: 'listOrders',
        summary: '8. Order History',
        description: 'Bookings that have left the cart, newest first. Use `GET /api/cart` for unpaid bookings.',
        security: bearer,
        parameters: [
          query('status', { type: 'string', enum: ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] }),
          ...pageParams,
        ],
        responses: {
          200: jsonResponse('Page of orders', {
            type: 'object',
            required: ['data', 'meta'],
            properties: { data: arrayOf(ref('BookingWithPayment')), meta: ref('PageMeta') },
          }),
          400: response('BadRequest'),
          ...authErrors,
        },
      },
    },

    '/api/profile': {
      get: {
        tags: ['Profile'],
        operationId: 'getProfile',
        summary: '9. Get Customer Profile',
        security: bearer,
        responses: {
          200: jsonResponse('Profile', ref('CustomerProfileWithStats')),
          ...authErrors,
          404: response('NotFound'),
        },
      },
      put: {
        tags: ['Profile'],
        operationId: 'updateProfile',
        summary: '10. Update Customer Profile',
        description:
          'Partial update: send only the fields to change. Send `null` to clear an optional field. ' +
          'Email and password cannot be changed here; unknown fields are rejected.',
        security: bearer,
        requestBody: {
          required: true,
          ...jsonContent(
            {
              type: 'object',
              minProperties: 1,
              additionalProperties: false,
              properties: {
                name: { type: 'string', minLength: 2, maxLength: 100 },
                phone: { ...phone, nullable: true },
                address: { type: 'string', maxLength: 500, nullable: true },
                city: { type: 'string', maxLength: 100, nullable: true },
                state: { type: 'string', maxLength: 100, nullable: true },
                pincode: { ...pincode, nullable: true },
                panNumber: { ...pan, nullable: true, description: 'Upper-cased before saving' },
              },
            },
            { address: '12 Anna Salai', city: 'Chennai', pincode: '600002' },
          ),
        },
        responses: {
          200: jsonResponse('Updated', messageWith({ customer: ref('CustomerProfile') }, ['customer'])),
          400: response('BadRequest'),
          ...authErrors,
          409: jsonResponse('Phone already used by another customer', ref('Error')),
        },
      },
    },
  },
};
