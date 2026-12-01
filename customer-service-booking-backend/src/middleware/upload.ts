import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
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

fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

/**
 * Accepts up to MAX_DOCUMENTS PDF/JPEG/PNG files in the `documents` field.
 * Files are stored under random names so client-supplied names never reach
 * the file system.
 */
export const uploadDocuments = multer({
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

/** Removes stored upload files, ignoring ones that are already gone. */
export async function removeUploadedFiles(fileNames: string[]): Promise<void> {
  await Promise.all(
    fileNames.map((fileName) =>
      fs.promises
        .rm(path.join(env.UPLOAD_DIR, path.basename(fileName)), { force: true })
        .catch((error) => console.error('Failed to remove upload', error)),
    ),
  );
}
