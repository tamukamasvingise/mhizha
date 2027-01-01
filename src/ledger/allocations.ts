// What money has been applied to an Invoice: the allocations to it, less any
// that were reversed. Kept in the ledger so Documents and Opening balances can read it without Payments.
import type { Cents } from "../core";
import type { Db } from "../db";

/** SQL for the money applied to the Invoice whose id is `id` (a column or `?`), for one row or a whole list. */
export const appliedToSql = (id: string) =>
  `(SELECT coalesce(sum(a.amount), 0) FROM allocation a
     WHERE a.to_id = ${id} AND a.reverses_id IS NULL
       AND NOT EXISTS (SELECT 1 FROM allocation r WHERE r.reverses_id = a.id))`;

/** Money applied to one Invoice, from Payments (and later Deposits and Credit). */
export function appliedTo(db: Db, invoiceId: string): Cents {
  return Number(
    db.get(`SELECT ${appliedToSql("?")} AS n`, [invoiceId])?.n ?? 0,
  );
}
