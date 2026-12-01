import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { pageMeta, paginationSchema } from '../../lib/pagination';
import { serviceSelect } from '../../lib/selects';
import { asyncHandler } from '../../middleware/asyncHandler';

const router = Router();

const listServicesSchema = paginationSchema.extend({
  search: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  providerId: z.string().uuid().optional(),
});

const listProvidersSchema = paginationSchema.extend({
  city: z.string().trim().min(1).max(100).optional(),
});

/** 2. Get Services (public catalog), filterable by category, city, provider. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, search, category, city, providerId } =
      listServicesSchema.parse(req.query);

    const where: Prisma.ServiceWhereInput = {
      isActive: true,
      provider: {
        isActive: true,
        ...(city && { city: { equals: city, mode: 'insensitive' } }),
      },
      ...(providerId && { providerId }),
      ...(category && { category: { equals: category, mode: 'insensitive' } }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [services, total] = await prisma.$transaction([
      prisma.service.findMany({
        where,
        select: serviceSelect,
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.service.count({ where }),
    ]);

    res.json({ data: services, meta: pageMeta(page, limit, total) });
  }),
);

/** 2. Get Service Providers, with the services each one offers. */
router.get(
  '/providers',
  asyncHandler(async (req, res) => {
    const { page, limit, city } = listProvidersSchema.parse(req.query);

    const where: Prisma.ServiceProviderWhereInput = {
      isActive: true,
      ...(city && { city: { equals: city, mode: 'insensitive' } }),
    };

    const [providers, total] = await prisma.$transaction([
      prisma.serviceProvider.findMany({
        where,
        select: {
          id: true,
          name: true,
          description: true,
          city: true,
          rating: true,
          phone: true,
          email: true,
          services: {
            where: { isActive: true },
            select: {
              id: true,
              name: true,
              category: true,
              price: true,
              durationMinutes: true,
            },
            orderBy: { name: 'asc' },
          },
        },
        orderBy: [{ rating: 'desc' }, { name: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.serviceProvider.count({ where }),
    ]);

    res.json({ data: providers, meta: pageMeta(page, limit, total) });
  }),
);

export default router;
