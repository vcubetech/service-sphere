import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/env';
import { HttpError } from '../lib/httpError';

export const MAX_DOCUMENTS = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const ALLOWED_TYPES: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

/** Leading bytes ("magic numbers") each allowed type must start with. */
const FILE_SIGNATURES: Record<string, Buffer> = {
  'application/pdf': Buffer.from('%PDF-', 'ascii'),
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]),
  'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
};

fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

/**
 * Accepts up to MAX_DOCUMENTS PDF/JPEG/PNG files in the `documents` field.
 * Files are stored under random names so client-supplied names never reach
 * the file system.
 */
const receiveDocuments = multer({
  storage: multer.diskStorage({
    destination: env.UPLOAD_DIR,
    filename: (_req, file, callback) =>
      callback(
        null,
        `${crypto.randomUUID()}${ALLOWED_TYPES[file.mimetype] ?? ''}`,
      ),
  }),
  limits: { fileSize: MAX_FILE_SIZE, files: MAX_DOCUMENTS },
  fileFilter: (_req, file, callback) => {
    if (ALLOWED_TYPES[file.mimetype]) {
      callback(null, true);
    } else {
      callback(HttpError.badRequest('Only PDF, JPEG and PNG documents are allowed'));
    }
  },
}).array('documents', MAX_DOCUMENTS);

/** Whether the file on disk really starts with the signature of its type. */
async function hasValidSignature(file: Express.Multer.File): Promise<boolean> {
  const signature = FILE_SIGNATURES[file.mimetype];
  if (!signature) {
    return false;
  }
  const handle = await fs.promises.open(file.path, 'r');
  try {
    const head = Buffer.alloc(signature.length);
    const { bytesRead } = await handle.read(head, 0, signature.length, 0);
    return bytesRead === signature.length && head.equals(signature);
  } finally {
    await handle.close();
  }
}

/**
 * The Content-Type of each part is chosen by the client, so check the file's
 * actual leading bytes too. Rejects the whole upload if any file is disguised.
 */
function verifyDocuments(req: Request, _res: Response, next: NextFunction): void {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  Promise.all(files.map(hasValidSignature))
    .then(async (results) => {
      if (results.every(Boolean)) {
        next();
        return;
      }
      await removeUploadedFiles(files.map((file) => file.filename));
      next(HttpError.badRequest('File contents do not match a PDF, JPEG or PNG document'));
    })
    .catch(async (error: unknown) => {
      await removeUploadedFiles(files.map((file) => file.filename));
      next(error);
    });
}

/**
 * Accepts up to MAX_DOCUMENTS PDF/JPEG/PNG files in the `documents` field and
 * verifies their contents. Use as route middleware before the handler.
 */
export const uploadDocuments = [receiveDocuments, verifyDocuments];

/** Absolute path of a stored upload; the base name strips any directories. */
export function uploadedFilePath(fileName: string): string {
  return path.join(env.UPLOAD_DIR, path.basename(fileName));
}

/** Removes stored upload files, ignoring ones that are already gone. */
export async function removeUploadedFiles(fileNames: string[]): Promise<void> {
  await Promise.all(
    fileNames.map((fileName) =>
      fs.promises
        .rm(uploadedFilePath(fileName), { force: true })
        .catch((error) => console.error('Failed to remove upload', error)),
    ),
  );
}
