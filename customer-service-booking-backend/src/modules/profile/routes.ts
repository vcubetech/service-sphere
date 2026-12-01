import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { HttpError } from '../../lib/httpError';
import { customerProfileSelect } from '../../lib/selects';
import { authenticate } from '../../middleware/auth';
import { asyncHandler } from '../../middleware/asyncHandler';

const router = Router();
router.use(authenticate);

// Email and password are deliberately not editable here.
const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().trim().regex(/^\+?[0-9]{7,15}$/, 'Invalid phone number').nullable(),
    address: z.string().trim().max(500).nullable(),
    city: z.string().trim().max(100).nullable(),
    state: z.string().trim().max(100).nullable(),
    pincode: z.string().trim().regex(/^[0-9]{6}$/, 'Pincode must be 6 digits').nullable(),
    panNumber: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Invalid PAN number')
      .nullable(),
  })
  .partial()
  .strict()
  .refine((input) => Object.keys(input).length > 0, 'No fields to update');

/** 9. Get Customer Profile */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const customer = await prisma.customer.findUnique({
      where: { id: req.user!.id },
      select: {
        ...customerProfileSelect,
        _count: { select: { bookings: true } },
      },
    });
    if (!customer) {
      throw HttpError.notFound('Customer not found');
    }
    res.json(customer);
  }),
);

/** 10. Update Customer Profile */
router.put(
  '/',
  asyncHandler(async (req, res) => {
    const input = updateProfileSchema.parse(req.body);

    const customer = await prisma.customer.update({
      where: { id: req.user!.id },
      data: input,
      select: customerProfileSelect,
    });
    res.json({ message: 'Profile updated', customer });
  }),
);

export default router;
