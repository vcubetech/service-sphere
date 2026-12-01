import { Router } from 'express';
import { PaymentMethod } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { HttpError } from '../../lib/httpError';
import { priceBreakdown, taxFor } from '../../lib/pricing';
import { paymentSelect, serviceSelect } from '../../lib/selects';
import { authenticate } from '../../middleware/auth';
import { asyncHandler } from '../../middleware/asyncHandler';

const router = Router();
router.use(authenticate);

const createPaymentSchema = z.object({
  bookingId: z.string().uuid(),
  method: z.nativeEnum(PaymentMethod),
  transactionRef: z.string().trim().min(1).max(100).optional(),
});

/** 6. Get Payment Details: amount breakdown and any recorded payment. */
router.get(
  '/:bookingId',
  asyncHandler(async (req, res) => {
    const bookingId = z.string().uuid().parse(req.params.bookingId);

    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, customerId: req.user!.id },
      select: {
        id: true,
        status: true,
        amount: true,
        scheduledAt: true,
        service: { select: serviceSelect },
        payment: { select: paymentSelect },
      },
    });
    if (!booking) {
      throw HttpError.notFound('Booking not found');
    }

    const { amount, payment, ...rest } = booking;
    res.json({
      booking: rest,
      // A recorded payment's amounts are authoritative; otherwise quote now.
      breakdown: payment
        ? {
            subtotal: payment.amount.toFixed(2),
            taxAmount: payment.taxAmount.toFixed(2),
            total: payment.totalAmount.toFixed(2),
          }
        : priceBreakdown([amount]),
      payment,
      isPayable: booking.status === 'IN_CART',
    });
  }),
);

/**
 * 7. Post Payment. Records a successful payment and confirms the booking.
 * NOTE: no payment gateway is connected; in production, verify the
 * transaction with the gateway (e.g. webhook/signature) before marking SUCCESS.
 */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = createPaymentSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({
        where: { id: input.bookingId, customerId: req.user!.id },
        select: { status: true, amount: true },
      });
      if (!booking) {
        throw HttpError.notFound('Booking not found');
      }

      // Conditional update so two concurrent payments can't both succeed.
      const { count } = await tx.booking.updateMany({
        where: { id: input.bookingId, status: 'IN_CART' },
        data: { status: 'CONFIRMED' },
      });
      if (count === 0) {
        throw HttpError.conflict('Booking is not awaiting payment');
      }

      const taxAmount = taxFor(booking.amount);
      return tx.payment.upsert({
        where: { bookingId: input.bookingId },
        create: {
          bookingId: input.bookingId,
          amount: booking.amount,
          taxAmount,
          totalAmount: booking.amount.add(taxAmount),
          method: input.method,
          transactionRef: input.transactionRef,
          status: 'SUCCESS',
          paidAt: new Date(),
        },
        update: {
          method: input.method,
          transactionRef: input.transactionRef,
          status: 'SUCCESS',
          paidAt: new Date(),
        },
        select: paymentSelect,
      });
    });

    res.status(201).json({
      message: 'Payment successful. Booking confirmed.',
      bookingId: input.bookingId,
      payment: result,
    });
  }),
);

export default router;
