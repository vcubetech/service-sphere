import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { HttpError } from '../../lib/httpError';
import { priceBreakdown } from '../../lib/pricing';
import { bookingSelect } from '../../lib/selects';
import { authenticate } from '../../middleware/auth';
import { asyncHandler } from '../../middleware/asyncHandler';
import { removeUploadedFiles } from '../../middleware/upload';

const router = Router();
router.use(authenticate);

/** 4. Get Service Cart: unpaid bookings plus a price summary. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await prisma.booking.findMany({
      where: { customerId: req.user!.id, status: 'IN_CART' },
      select: bookingSelect,
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      items,
      count: items.length,
      summary: priceBreakdown(items.map((item) => item.amount)),
    });
  }),
);

/** 5. Delete Cart Booking: only unpaid (IN_CART) bookings can be removed. */
router.delete(
  '/:bookingId',
  asyncHandler(async (req, res) => {
    const bookingId = z.string().uuid().parse(req.params.bookingId);

    const deleted = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({
        where: { id: bookingId, customerId: req.user!.id },
        select: { status: true, documents: { select: { fileName: true } } },
      });
      if (!booking) {
        throw HttpError.notFound('Booking not found');
      }
      if (booking.status !== 'IN_CART') {
        throw HttpError.conflict('Only bookings in the cart can be removed');
      }
      // Status check in the delete guards against a concurrent payment.
      const { count } = await tx.booking.deleteMany({
        where: { id: bookingId, status: 'IN_CART' },
      });
      if (count === 0) {
        throw HttpError.conflict('Booking is no longer in the cart');
      }
      return booking;
    });

    await removeUploadedFiles(deleted.documents.map((doc) => doc.fileName));
    res.json({ message: 'Booking removed from cart', bookingId });
  }),
);

export default router;
