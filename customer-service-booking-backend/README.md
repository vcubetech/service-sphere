# Customer Service Booking API

Backend for customers to browse service providers (e.g. tax filing, GST, accounting), book a service with supporting documents, pay, and view order history. Built with Express, TypeScript, Prisma, PostgreSQL, JWT and Multer.

## Requirements
- Node.js 20+
- Docker Desktop or PostgreSQL 16
- npm

## Run locally

```powershell
docker compose up -d                # PostgreSQL on host port 5435
npm install
Copy-Item .env.example .env
npm run prisma:migrate -- --name init
npm run db:seed
npm run dev
```

API: <http://localhost:4001>
Swagger UI: <http://localhost:4001/docs>
Health: <http://localhost:4001/health>

Demo login: `customer@demo.com` / `Demo@12345` (change before sharing or deploying).

## Endpoints

| No. | API | Method | Endpoint | Auth |
|---|---|---|---|---|
| 1 | Customer Register | POST | `/api/auth/register` | – |
| 1 | Customer Login | POST | `/api/auth/login` | – |
| 2 | Get Services | GET | `/api/services` | – |
| 2 | Get Service Providers | GET | `/api/services/providers` | – |
| 3 | Create Service Booking | POST | `/api/bookings` | Bearer |
| 4 | Get Service Cart | GET | `/api/cart` | Bearer |
| 5 | Delete Cart Booking | DELETE | `/api/cart/:bookingId` | Bearer |
| 6 | Get Payment Details | GET | `/api/payments/:bookingId` | Bearer |
| 7 | Post Payment | POST | `/api/payments` | Bearer |
| 8 | Order History | GET | `/api/orders` | Bearer |
| 9 | Get Customer Profile | GET | `/api/profile` | Bearer |
| 10 | Update Customer Profile | PUT | `/api/profile` | Bearer |

## Booking flow

1. `POST /api/bookings` creates a booking with status `IN_CART`. The service price is copied onto the booking.
2. `GET /api/cart` lists unpaid bookings with subtotal, tax (`TAX_RATE`, default 18%) and total.
3. `GET /api/payments/:bookingId` returns the amount breakdown.
4. `POST /api/payments` records the payment and moves the booking to `CONFIRMED`.
5. `GET /api/orders` lists everything that has left the cart.

Only `IN_CART` bookings can be deleted from the cart or paid.

### Uploading documents

```bash
curl -X POST http://localhost:4001/api/bookings \
  -H "Authorization: Bearer <token>" \
  -F serviceId=<service-uuid> \
  -F scheduledAt=2027-01-15T10:00:00Z \
  -F "notes=Please review Form 16" \
  -F documents=@form16.pdf \
  -F documents=@pan.jpg
```

Up to 5 files per booking, PDF/JPEG/PNG only, 5 MB each. Files are saved under `UPLOAD_DIR` with random names; only metadata is returned by the API.

## Before production
- Payments are **simulated**: connect a gateway (Razorpay, Stripe, etc.) and verify transactions server-side before marking them `SUCCESS`.
- Move uploads to private object storage (e.g. S3) with malware scanning.
- Add admin/provider endpoints for managing services and booking status, plus automated tests.
