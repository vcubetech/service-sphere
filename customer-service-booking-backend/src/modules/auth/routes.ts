import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { customerProfileSelect } from '../../lib/selects';
import { signAccessToken } from '../../middleware/auth';
import { asyncHandler } from '../../middleware/asyncHandler';

const router = Router();

const BCRYPT_ROUNDS = 12;

/**
 * Compared against when the email is unknown, so a login for a missing account
 * takes as long as one with a wrong password and doesn't reveal which emails
 * are registered.
 */
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_ROUNDS);

const email = z.string().trim().email().transform((value) => value.toLowerCase());

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  phone: z.string().trim().regex(/^\+?[0-9]{7,15}$/, 'Invalid phone number').optional(),
  password: z.string().min(8).max(128),
  address: z.string().trim().max(500).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  pincode: z.string().trim().regex(/^[0-9]{6}$/, 'Pincode must be 6 digits').optional(),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1),
});

/** 1. Customer Register */
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { password, ...input } = registerSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const customer = await prisma.customer.create({
      data: { ...input, passwordHash },
      select: customerProfileSelect,
    });

    res.status(201).json({
      message: 'Registration successful',
      token: signAccessToken(customer),
      customer,
    });
  }),
);

/** 1. Customer Login */
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);

    const customer = await prisma.customer.findUnique({
      where: { email: input.email },
    });
    const passwordMatches = await bcrypt.compare(
      input.password,
      customer?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!customer || !passwordMatches) {
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }
    if (!customer.isActive) {
      res.status(403).json({ message: 'Account disabled' });
      return;
    }

    res.json({
      token: signAccessToken(customer),
      customer: { id: customer.id, name: customer.name, email: customer.email },
    });
  }),
);

export default router;
