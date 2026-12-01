import { Prisma } from '@prisma/client';
import { env } from '../config/env';

export interface PriceBreakdown {
  subtotal: string;
  taxRate: number;
  taxAmount: string;
  total: string;
}

/** Tax for a pre-tax amount, rounded to paise. */
export function taxFor(amount: Prisma.Decimal): Prisma.Decimal {
  return amount.mul(env.TAX_RATE).toDecimalPlaces(2);
}

/** Subtotal, tax and total for one or more booking amounts, as 2-dp strings. */
export function priceBreakdown(amounts: Prisma.Decimal[]): PriceBreakdown {
  const subtotal = amounts.reduce(
    (sum, amount) => sum.add(amount),
    new Prisma.Decimal(0),
  );
  const taxAmount = amounts.reduce(
    (sum, amount) => sum.add(taxFor(amount)),
    new Prisma.Decimal(0),
  );
  return {
    subtotal: subtotal.toFixed(2),
    taxRate: env.TAX_RATE,
    taxAmount: taxAmount.toFixed(2),
    total: subtotal.add(taxAmount).toFixed(2),
  };
}
