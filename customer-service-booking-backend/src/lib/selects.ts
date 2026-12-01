import { Prisma } from '@prisma/client';

export const customerProfileSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  address: true,
  city: true,
  state: true,
  pincode: true,
  panNumber: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.CustomerSelect;

export const serviceSelect = {
  id: true,
  name: true,
  category: true,
  description: true,
  price: true,
  durationMinutes: true,
  provider: {
    select: { id: true, name: true, city: true, rating: true, phone: true },
  },
} satisfies Prisma.ServiceSelect;

export const documentSelect = {
  id: true,
  originalName: true,
  mimeType: true,
  size: true,
  createdAt: true,
} satisfies Prisma.BookingDocumentSelect;

export const bookingSelect = {
  id: true,
  status: true,
  amount: true,
  scheduledAt: true,
  address: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  service: { select: serviceSelect },
  documents: { select: documentSelect },
} satisfies Prisma.BookingSelect;

export const paymentSelect = {
  id: true,
  amount: true,
  taxAmount: true,
  totalAmount: true,
  method: true,
  status: true,
  transactionRef: true,
  paidAt: true,
  createdAt: true,
} satisfies Prisma.PaymentSelect;
