import { Router } from 'express';
import { BookingStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { pageMeta, paginationSchema } from '../../lib/pagination';
import { bookingSelect, paymentSelect } from '../../lib/selects';
import { authenticate } from '../../middleware/auth';
import { asyncHandler } from '../../middleware/asyncHandler';

const router = Router();
router.use(authenticate);

const listOrdersSchema = paginationSchema.extend({
  status: z
    .nativeEnum(BookingStatus)
    .refine((status) => status !== 'IN_CART', 'Use GET /api/cart for unpaid bookings')
    .optional(),
});

/** 8. Order History: every booking that has left the cart, newest first. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, status } = listOrdersSchema.parse(req.query);

    const where: Prisma.BookingWhereInput = {
      customerId: req.user!.id,
      status: status ?? { not: 'IN_CART' },
    };

    const [orders, total] = await prisma.$transaction([
      prisma.booking.findMany({
        where,
        select: { ...bookingSelect, payment: { select: paymentSelect } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.booking.count({ where }),
    ]);

    res.json({ data: orders, meta: pageMeta(page, limit, total) });
  }),
);

export default router;
