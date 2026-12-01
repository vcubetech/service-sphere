import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { HttpError } from '../../lib/httpError';
import { bookingSelect, paymentSelect } from '../../lib/selects';
import { authenticate } from '../../middleware/auth';
import { asyncHandler } from '../../middleware/asyncHandler';
import {
  removeUploadedFiles,
  uploadDocuments,
  uploadedFilePath,
} from '../../middleware/upload';

const router = Router();
router.use(authenticate);

// Fields arrive as strings when sent as multipart/form-data, so coerce dates.
const createBookingSchema = z.object({
  serviceId: z.string().uuid(),
  scheduledAt: z.coerce
    .date()
    .refine((date) => date.getTime() > Date.now(), 'scheduledAt must be in the future')
    .optional(),
  address: z.string().trim().min(5).max(500).optional(),
  notes: z.string().trim().max(1000).optional(),
});

/**
 * 3. Create Service Booking. Accepts JSON, or multipart/form-data with up to
 * five files in the `documents` field. The booking starts IN_CART until paid.
 */
router.post(
  '/',
  uploadDocuments,
  asyncHandler(async (req, res) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];

    try {
      const input = createBookingSchema.parse(req.body);

      const service = await prisma.service.findFirst({
        where: { id: input.serviceId, isActive: true, provider: { isActive: true } },
        select: { price: true },
      });
      if (!service) {
        throw HttpError.notFound('Service not found or unavailable');
      }

      const booking = await prisma.booking.create({
        data: {
          ...input,
          customerId: req.user!.id,
          amount: service.price,
          documents: {
            create: files.map((file) => ({
              originalName: file.originalname,
              fileName: file.filename,
              mimeType: file.mimetype,
              size: file.size,
            })),
          },
        },
        select: bookingSelect,
      });

      res.status(201).json({ message: 'Service added to cart', booking });
    } catch (error) {
      // Don't leave orphaned files on disk when the booking isn't created.
      await removeUploadedFiles(files.map((file) => file.filename));
      throw error;
    }
  }),
);

/** Get one of the customer's bookings with its documents and payment. */
router.get(
  '/:bookingId',
  asyncHandler(async (req, res) => {
    const bookingId = z.string().uuid().parse(req.params.bookingId);

    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, customerId: req.user!.id },
      select: { ...bookingSelect, payment: { select: paymentSelect } },
    });
    if (!booking) {
      throw HttpError.notFound('Booking not found');
    }
    res.json(booking);
  }),
);

/** Download one document attached to the customer's own booking. */
router.get(
  '/:bookingId/documents/:documentId',
  asyncHandler(async (req, res) => {
    const bookingId = z.string().uuid().parse(req.params.bookingId);
    const documentId = z.string().uuid().parse(req.params.documentId);

    const document = await prisma.bookingDocument.findFirst({
      where: { id: documentId, bookingId, booking: { customerId: req.user!.id } },
      select: { fileName: true, originalName: true, mimeType: true },
    });
    if (!document) {
      throw HttpError.notFound('Document not found');
    }

    res.type(document.mimeType);
    await new Promise<void>((resolve, reject) =>
      res.download(uploadedFilePath(document.fileName), document.originalName, (error) =>
        error ? reject(error) : resolve(),
      ),
    ).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT' && !res.headersSent) {
        throw HttpError.notFound('Document file is no longer available');
      }
      throw error;
    });
  }),
);

export default router;
