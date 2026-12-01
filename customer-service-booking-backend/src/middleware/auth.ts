import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AuthCustomer } from '../types';

const JWT_ALGORITHM = 'HS256';

/** Issues a signed access token carrying the customer's id and email. */
export function signAccessToken(customer: AuthCustomer): string {
  return jwt.sign({ id: customer.id, email: customer.email }, env.JWT_SECRET, {
    algorithm: JWT_ALGORITHM,
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

/** Verifies a token and returns its customer, or null if invalid or expired. */
function verifyAccessToken(token: string): AuthCustomer | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: [JWT_ALGORITHM],
    });
    if (
      typeof payload === 'string' ||
      typeof payload.id !== 'string' ||
      typeof payload.email !== 'string'
    ) {
      return null;
    }
    return { id: payload.id, email: payload.email };
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return null; // also covers TokenExpiredError and NotBeforeError
    }
    throw error;
  }
}

/**
 * Requires a valid Bearer token for a customer whose account still exists and
 * is active, so disabling an account takes effect before its token expires.
 */
export function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  const match = header?.match(/^Bearer\s+(\S+)$/i);
  if (!match) {
    res.status(401).json({ message: 'Authentication required' });
    return;
  }

  const user = verifyAccessToken(match[1]);
  if (!user) {
    res.status(401).json({ message: 'Invalid or expired token' });
    return;
  }

  prisma.customer
    .findUnique({ where: { id: user.id }, select: { isActive: true } })
    .then((customer) => {
      if (!customer) {
        res.status(401).json({ message: 'Invalid or expired token' });
        return;
      }
      if (!customer.isActive) {
        res.status(403).json({ message: 'Account disabled' });
        return;
      }
      req.user = user;
      next();
    })
    .catch(next);
}
