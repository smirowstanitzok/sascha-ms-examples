// services/billing/src/invoice.ts
import { priceInCents, type Rental } from '@bike-rental/shared';

export function invoiceTotal(rentals: Rental[]): string {
  const cents = rentals.reduce((sum, r) => sum + priceInCents(r), 0);
  return `${(cents / 100).toFixed(2)} EUR (${process.env.CURRENCY_NOTE ?? 'incl. VAT'})`;
}
