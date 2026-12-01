# Customer Service Booking API: Request & Response Payloads

Input and output payloads for every endpoint. The live, interactive version is Swagger UI at `/docs`; the spec is in [src/openapi.ts](../src/openapi.ts).

## Contents

- [Conventions](#conventions)
- [1. Auth](#1-auth)
- [2. Services](#2-services)
- [3. Bookings](#3-bookings)
- [4–5. Cart](#45-cart)
- [6–7. Payments](#67-payments)
- [8. Orders](#8-orders)
- [9–10. Profile](#910-profile)
- [Error responses](#error-responses)

## Conventions

Every endpoint takes and returns JSON, except booking creation (which also takes multipart/form-data) and document download (which returns a file).

| Item | Value |
| --- | --- |
| Base URL (local) | `http://localhost:4001` |
| Interactive docs | `/docs` (Swagger UI), `/openapi.json` (spec) |
| Auth header | `Authorization: Bearer <token>` from register or login |
| Request body | `Content-Type: application/json` unless stated |
| IDs | UUID strings |
| Dates | ISO 8601 UTC strings, e.g. `2027-01-15T10:00:00.000Z` |
| Money | Decimal **strings** in INR, e.g. `"999"` or `"1178.82"`, never numbers |
| Text inputs | Leading and trailing spaces are trimmed; email is stored lower-case |

Paginated list endpoints accept `page` (default 1) and `limit` (default 20, max 100) and return this envelope:

```json
{
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 }
}
```

Rate limits: 300 requests per 15 minutes per IP on `/api`, plus 10 failed attempts per 15 minutes on `/api/auth`.

## 1. Auth

Both endpoints are public and return a JWT `token` to send on every other call.

### Customer Register: `POST /api/auth/register`

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| name | string | Yes | 2 to 100 characters |
| email | string | Yes | Valid email; must be unique |
| password | string | Yes | 8 to 128 characters |
| phone | string | No | 7 to 15 digits, optional leading `+`; must be unique |
| address | string | No | Up to 500 characters |
| city | string | No | Up to 100 characters |
| state | string | No | Up to 100 characters |
| pincode | string | No | Exactly 6 digits |

Input:

```json
{
  "name": "Ravi Kumar",
  "email": "ravi@example.com",
  "phone": "9876543210",
  "password": "Secret@123",
  "city": "Chennai",
  "state": "Tamil Nadu",
  "pincode": "600001"
}
```

Output `201 Created`:

```json
{
  "message": "Registration successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "customer": {
    "id": "8b1f2c3d-4e5f-4a6b-9c7d-0e1f2a3b4c5d",
    "name": "Ravi Kumar",
    "email": "ravi@example.com",
    "phone": "9876543210",
    "address": null,
    "city": "Chennai",
    "state": "Tamil Nadu",
    "pincode": "600001",
    "panNumber": null,
    "createdAt": "2026-12-02T09:30:00.000Z",
    "updatedAt": "2026-12-02T09:30:00.000Z"
  }
}
```

Errors: `400` validation failed, `409` email or phone already registered, `429` too many failed attempts.

### Customer Login: `POST /api/auth/login`

Input:

```json
{
  "email": "customer@demo.com",
  "password": "Demo@12345"
}
```

Output `200 OK`:

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "customer": {
    "id": "8b1f2c3d-4e5f-4a6b-9c7d-0e1f2a3b4c5d",
    "name": "Demo Customer",
    "email": "customer@demo.com"
  }
}
```

Errors: `400` validation failed, `401` `{ "message": "Invalid credentials" }`, `403` `{ "message": "Account disabled" }`, `429` too many failed attempts.

## 2. Services

Both catalog endpoints are public, take query parameters only, and return the paginated envelope. Only active services from active providers are listed.

### Get Services: `GET /api/services`

| Query param | Type | Description |
| --- | --- | --- |
| search | string | Case-insensitive match on name or description |
| category | string | Exact category, case-insensitive (Tax Filing, GST, Accounting, Consultation) |
| city | string | Provider's city, case-insensitive |
| providerId | UUID | Services of one provider |
| page, limit | integer | Pagination |

Input: `GET /api/services?category=GST&city=Bengaluru&page=1&limit=20`

Output `200 OK` (sorted by category, then name):

```json
{
  "data": [
    {
      "id": "5d6e7f80-1a2b-4c3d-8e9f-0a1b2c3d4e5f",
      "name": "GST Registration",
      "category": "GST",
      "description": null,
      "price": "1999",
      "durationMinutes": 90,
      "provider": {
        "id": "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
        "name": "QuickBooks Tax Hub",
        "city": "Bengaluru",
        "rating": "4.3",
        "phone": "9000000002"
      }
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

This object is the **Service** shape used in the sections below.

### Get Service Providers: `GET /api/services/providers`

| Query param | Type | Description |
| --- | --- | --- |
| city | string | Case-insensitive |
| page, limit | integer | Pagination |

Input: `GET /api/services/providers?city=Chennai`

Output `200 OK` (highest rated first):

```json
{
  "data": [
    {
      "id": "f0e1d2c3-b4a5-4968-8776-655443322110",
      "name": "Sharma & Associates",
      "description": "Chartered accountants for individual and business tax filing",
      "city": "Chennai",
      "rating": "4.6",
      "phone": "9000000001",
      "email": "contact@sharma-associates.example",
      "services": [
        {
          "id": "11111111-2222-4333-8444-555555555555",
          "name": "ITR Filing - Salaried",
          "category": "Tax Filing",
          "price": "999",
          "durationMinutes": 60
        }
      ]
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

Errors (both): `400` invalid query parameter, e.g. `limit` above 100.

## 3. Bookings

Creating a booking adds it to the cart with status `IN_CART` and copies the current service price into `amount`. All booking endpoints need the Bearer token.

### Create Service Booking: `POST /api/bookings`

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| serviceId | UUID | Yes | An active service |
| scheduledAt | ISO date-time | No | Must be in the future |
| address | string | No | 5 to 500 characters |
| notes | string | No | Up to 1000 characters |
| documents | file(s) | No | Multipart only; up to 5 files, PDF/JPEG/PNG, 5 MB each |

Input as JSON (no files):

```json
{
  "serviceId": "11111111-2222-4333-8444-555555555555",
  "scheduledAt": "2027-01-15T10:00:00Z",
  "address": "12 Anna Salai, Chennai",
  "notes": "Please review Form 16"
}
```

Input as `multipart/form-data` (with files):

```bash
curl -X POST http://localhost:4001/api/bookings \
  -H "Authorization: Bearer <token>" \
  -F serviceId=11111111-2222-4333-8444-555555555555 \
  -F scheduledAt=2027-01-15T10:00:00Z \
  -F "notes=Please review Form 16" \
  -F documents=@form16.pdf \
  -F documents=@pan.jpg
```

Output `201 Created`:

```json
{
  "message": "Service added to cart",
  "booking": {
    "id": "b0000000-1111-4222-8333-444444444444",
    "status": "IN_CART",
    "amount": "999",
    "scheduledAt": "2027-01-15T10:00:00.000Z",
    "address": "12 Anna Salai, Chennai",
    "notes": "Please review Form 16",
    "createdAt": "2026-12-02T09:45:00.000Z",
    "updatedAt": "2026-12-02T09:45:00.000Z",
    "service": {
      "id": "11111111-2222-4333-8444-555555555555",
      "name": "ITR Filing - Salaried",
      "category": "Tax Filing",
      "description": null,
      "price": "999",
      "durationMinutes": 60,
      "provider": {
        "id": "f0e1d2c3-b4a5-4968-8776-655443322110",
        "name": "Sharma & Associates",
        "city": "Chennai",
        "rating": "4.6",
        "phone": "9000000001"
      }
    },
    "documents": [
      {
        "id": "d0c00000-1111-4222-8333-444444444444",
        "originalName": "form16.pdf",
        "mimeType": "application/pdf",
        "size": 204800,
        "createdAt": "2026-12-02T09:45:00.000Z"
      }
    ]
  }
}
```

This `booking` object is the **Booking** shape used by the cart and orders sections below.

Errors: `400` validation failed or file contents are not a real PDF/JPEG/PNG, `401`, `403`, `404` service not found or unavailable, `413` a file is over 5 MB.

### Get Booking: `GET /api/bookings/{bookingId}`

Input: path parameter `bookingId` (UUID). No body.

Output `200 OK`: the Booking shape plus a `payment` field, which is `null` until paid and otherwise the Payment shape from the [Payments](#67-payments) section.

Errors: `400` invalid UUID, `401`, `403`, `404` not found or belongs to another customer.

### Download Booking Document: `GET /api/bookings/{bookingId}/documents/{documentId}`

Input: path parameters `bookingId` and `documentId` (UUIDs). No body.

Output `200 OK`: the file itself (`application/pdf`, `image/jpeg` or `image/png`), with `Content-Disposition: attachment` and the original file name.

Errors: `400` invalid UUID, `401`, `403`, `404` document not found or the file is gone.

## 4–5. Cart

The cart holds the customer's unpaid (`IN_CART`) bookings. Both endpoints need the Bearer token.

### Get Service Cart: `GET /api/cart`

Input: no parameters, no body.

Output `200 OK` (newest first; tax uses the configured rate, default 18%):

```json
{
  "items": [
    {
      "id": "b0000000-1111-4222-8333-444444444444",
      "status": "IN_CART",
      "amount": "999",
      "scheduledAt": "2027-01-15T10:00:00.000Z",
      "address": "12 Anna Salai, Chennai",
      "notes": "Please review Form 16",
      "createdAt": "2026-12-02T09:45:00.000Z",
      "updatedAt": "2026-12-02T09:45:00.000Z",
      "service": { "...": "Service object, as in Get Services" },
      "documents": []
    }
  ],
  "count": 1,
  "summary": {
    "subtotal": "999.00",
    "taxRate": 0.18,
    "taxAmount": "179.82",
    "total": "1178.82"
  }
}
```

Errors: `401`, `403`.

### Delete Cart Booking: `DELETE /api/cart/{bookingId}`

Input: path parameter `bookingId` (UUID). No body. Also deletes the booking's uploaded documents.

Output `200 OK`:

```json
{
  "message": "Booking removed from cart",
  "bookingId": "b0000000-1111-4222-8333-444444444444"
}
```

Errors: `400` invalid UUID, `401`, `403`, `404` not found, `409` `{ "message": "Only bookings in the cart can be removed" }` when the booking is already paid.

## 6–7. Payments

Paying an `IN_CART` booking records the payment and moves the booking to `CONFIRMED`. Payments are simulated for now: no gateway is connected. Both endpoints need the Bearer token.

### Get Payment Details: `GET /api/payments/{bookingId}`

Input: path parameter `bookingId` (UUID). No body.

Output `200 OK` before payment (`payment` is `null`, breakdown quoted at the current tax rate):

```json
{
  "booking": {
    "id": "b0000000-1111-4222-8333-444444444444",
    "status": "IN_CART",
    "scheduledAt": "2027-01-15T10:00:00.000Z",
    "service": { "...": "Service object, as in Get Services" }
  },
  "breakdown": {
    "subtotal": "999.00",
    "taxRate": 0.18,
    "taxAmount": "179.82",
    "total": "1178.82"
  },
  "payment": null,
  "isPayable": true
}
```

After payment, `breakdown` comes from the recorded payment (no `taxRate` field), `payment` holds the Payment object below, and `isPayable` is `false`.

Errors: `400` invalid UUID, `401`, `403`, `404` not found.

### Post Payment: `POST /api/payments`

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| bookingId | UUID | Yes | A booking of yours with status `IN_CART` |
| method | string | Yes | `UPI`, `CARD`, `NET_BANKING`, `WALLET` or `CASH` |
| transactionRef | string | No | 1 to 100 characters |

Input:

```json
{
  "bookingId": "b0000000-1111-4222-8333-444444444444",
  "method": "UPI",
  "transactionRef": "UPI-REF-123456"
}
```

Output `201 Created`. The `payment` object is the **Payment** shape:

```json
{
  "message": "Payment successful. Booking confirmed.",
  "bookingId": "b0000000-1111-4222-8333-444444444444",
  "payment": {
    "id": "9a000000-1111-4222-8333-444444444444",
    "amount": "999",
    "taxAmount": "179.82",
    "totalAmount": "1178.82",
    "method": "UPI",
    "status": "SUCCESS",
    "transactionRef": "UPI-REF-123456",
    "paidAt": "2026-12-02T10:00:00.000Z",
    "createdAt": "2026-12-02T10:00:00.000Z"
  }
}
```

Errors: `400` validation failed, `401`, `403`, `404` booking not found, `409` `{ "message": "Booking is not awaiting payment" }` when it is already paid.

## 8. Orders

Order history lists every booking that has left the cart, newest first. It needs the Bearer token.

### Order History: `GET /api/orders`

| Query param | Type | Description |
| --- | --- | --- |
| status | string | Optional: `CONFIRMED`, `IN_PROGRESS`, `COMPLETED` or `CANCELLED` (`IN_CART` is rejected; use the cart) |
| page, limit | integer | Pagination |

Input: `GET /api/orders?status=CONFIRMED&page=1&limit=20`

Output `200 OK`. Each item is the Booking shape plus its `payment`:

```json
{
  "data": [
    {
      "id": "b0000000-1111-4222-8333-444444444444",
      "status": "CONFIRMED",
      "amount": "999",
      "scheduledAt": "2027-01-15T10:00:00.000Z",
      "address": "12 Anna Salai, Chennai",
      "notes": "Please review Form 16",
      "createdAt": "2026-12-02T09:45:00.000Z",
      "updatedAt": "2026-12-02T10:00:00.000Z",
      "service": { "...": "Service object, as in Get Services" },
      "documents": [],
      "payment": {
        "id": "9a000000-1111-4222-8333-444444444444",
        "amount": "999",
        "taxAmount": "179.82",
        "totalAmount": "1178.82",
        "method": "UPI",
        "status": "SUCCESS",
        "transactionRef": "UPI-REF-123456",
        "paidAt": "2026-12-02T10:00:00.000Z",
        "createdAt": "2026-12-02T10:00:00.000Z"
      }
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

Errors: `400` invalid status or pagination, `401`, `403`.

## 9–10. Profile

The profile endpoints read and update the logged-in customer. Both need the Bearer token; email and password cannot be changed here.

### Get Customer Profile: `GET /api/profile`

Input: no parameters, no body.

Output `200 OK`:

```json
{
  "id": "8b1f2c3d-4e5f-4a6b-9c7d-0e1f2a3b4c5d",
  "name": "Ravi Kumar",
  "email": "ravi@example.com",
  "phone": "9876543210",
  "address": "12 Anna Salai",
  "city": "Chennai",
  "state": "Tamil Nadu",
  "pincode": "600001",
  "panNumber": "ABCDE1234F",
  "createdAt": "2026-12-02T09:30:00.000Z",
  "updatedAt": "2026-12-02T09:30:00.000Z",
  "_count": { "bookings": 3 }
}
```

Errors: `401`, `403`, `404` customer not found.

### Update Customer Profile: `PUT /api/profile`

Send only the fields to change (at least one). Send `null` to clear an optional field. Any other field, such as `email`, is rejected with `400`.

| Field | Type | Rules |
| --- | --- | --- |
| name | string | 2 to 100 characters; cannot be `null` |
| phone | string or null | 7 to 15 digits, optional leading `+`; must be unique |
| address | string or null | Up to 500 characters |
| city | string or null | Up to 100 characters |
| state | string or null | Up to 100 characters |
| pincode | string or null | Exactly 6 digits |
| panNumber | string or null | Format `ABCDE1234F`; converted to upper case |

Input:

```json
{
  "address": "12 Anna Salai",
  "city": "Chennai",
  "pincode": "600002",
  "panNumber": "abcde1234f"
}
```

Output `200 OK` (the customer has no `_count` here):

```json
{
  "message": "Profile updated",
  "customer": {
    "id": "8b1f2c3d-4e5f-4a6b-9c7d-0e1f2a3b4c5d",
    "name": "Ravi Kumar",
    "email": "ravi@example.com",
    "phone": "9876543210",
    "address": "12 Anna Salai",
    "city": "Chennai",
    "state": "Tamil Nadu",
    "pincode": "600002",
    "panNumber": "ABCDE1234F",
    "createdAt": "2026-12-02T09:30:00.000Z",
    "updatedAt": "2026-12-02T10:15:00.000Z"
  }
}
```

Errors: `400` validation failed, no fields, or unknown field; `401`; `403`; `409` phone already used by another customer.

## Error responses

Every error returns JSON with a `message`; validation errors (`400`) also include an `issues` list naming each failing field.

```json
{ "message": "Booking not found" }
```

```json
{
  "message": "Request validation failed",
  "issues": [
    {
      "code": "invalid_string",
      "validation": "email",
      "path": ["email"],
      "message": "Invalid email"
    }
  ]
}
```

| Status | When | Example `message` |
| --- | --- | --- |
| 400 | Invalid body, query or path value; malformed JSON; bad upload | `Request validation failed`, `Malformed JSON in request body` |
| 401 | Token missing, invalid or expired; wrong login | `Authentication required`, `Invalid or expired token`, `Invalid credentials` |
| 403 | Customer account disabled | `Account disabled` |
| 404 | Record or route not found, or it belongs to another customer | `Booking not found`, `Route not found: GET /api/x` |
| 409 | Duplicate email/phone, or the booking is in the wrong state | `A record with that value already exists`, `Booking is not awaiting payment` |
| 413 | Uploaded file over 5 MB | `Upload failed: File too large` |
| 429 | Rate limit exceeded | `Too many requests, please try again later` |
| 500 | Unexpected server error | `Internal server error` |
