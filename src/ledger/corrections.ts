// What Cancels and Write-offs left in the records, read without the rest of
// the app, so Documents, Payments and Opening balances can work out a status
// without importing corrections. Plain TypeScript over the records.
import type { Cents } from "../core";
import type { Db } from "../db";
import { reverseEntry } from ".";

/** A Cancelled Invoice, Receipt or Refund: the day it counts and why. */
export type Cancelled = {
  date: string;
  reason: string;
  /** The number of the Invoice that replaced it, once that is Issued. */
  replacedBy: string | null;
  /** The replacement, a Draft until it is Issued. */
  replacementId: string | null;
};

/** The Cancel of an Invoice, Receipt or Refund, or null when it is not Cancelled. */
export function cancellationOf(db: Db, documentId: string): Cancelled | null {
  const r = db.get(
    "SELECT cancel_date, reason FROM cancellation WHERE document_id = ?",
    [documentId],
  );
  if (!r) return null;
  const next = replacementOf(db, documentId);
  return {
    date: String(r.cancel_date),
    reason: String(r.reason),
    replacedBy: next?.number ?? null,
    replacementId: next?.id ?? null,
  };
}

/** True when the Document has been Cancelled (a Quotation's Cancel is a quotation_event, not this). */
export const isCancelled = (db: Db, documentId: string): boolean =>
  db.get("SELECT 1 AS x FROM cancellation WHERE document_id = ?", [
    documentId,
  ]) !== undefined;

/** The Invoice made to replace a Cancelled one: the latest not deleted, with its number once Issued. */
export function replacementOf(
  db: Db,
  documentId: string,
): { id: string; number: string | null } | null {
  const r = db.get(
    "SELECT id, printed_number FROM document WHERE replaces_id = ? AND deleted_at IS NULL ORDER BY number IS NULL, rowid DESC LIMIT 1",
    [documentId],
  );
  return r
    ? {
        id: String(r.id),
        number: r.printed_number == null ? null : String(r.printed_number),
      }
    : null;
}

export type WriteOff = {
  id: string;
  toId: string;
  date: string;
  amount: Cents;
  reason: string;
  /** The day it was undone, or null while it stands. */
  undoneOn: string | null;
  undoReason: string;
};

/** Every Write-off of an Invoice or Opening balance item, oldest first, undone ones too. */
export function writeOffsOf(db: Db, toId: string): WriteOff[] {
  return db
    .all("SELECT * FROM write_off WHERE to_id = ? ORDER BY rowid", [toId])
    .map((r) => ({
      id: String(r.id),
      toId: String(r.to_id),
      date: String(r.write_off_date),
      amount: Number(r.amount),
      reason: String(r.reason),
      undoneOn: r.undone_on == null ? null : String(r.undone_on),
      undoReason: String(r.undo_reason),
    }));
}

/** SQL for what stands written off on the record whose id is `id` (a column or `?`), for one row or a whole list. */
export const writtenOffSql = (id: string) =>
  `(SELECT coalesce(sum(w.amount), 0) FROM write_off w WHERE w.to_id = ${id} AND w.undone_on IS NULL)`;

/** What stands written off on an Invoice or Opening balance item. */
export function writtenOff(db: Db, toId: string): Cents {
  return Number(db.get(`SELECT ${writtenOffSql("?")} AS n`, [toId])?.n ?? 0);
}

/**
 * Undoes one Write-off: its exact reverse, dated the day of the undo, with the
 * reason. Call inside the save that needs it.
 */
export function undoWriteOffRecord(
  db: Db,
  id: string,
  c: { accountingDate: string; recordedAt: string; reason: string },
) {
  const r = db.get(
    "SELECT journal_entry_id FROM write_off WHERE id = ? AND undone_on IS NULL",
    [id],
  );
  if (!r) throw new Error(`No Write-off ${id} to undo`);
  const entry = reverseEntry(db, String(r.journal_entry_id), c);
  db.update("write_off", id, {
    undone_on: c.accountingDate,
    undo_reason: c.reason,
    undo_entry_id: entry,
  });
}

/** Undoes every Write-off standing on an Invoice or Opening balance item, as when it is Cancelled. */
export function undoWriteOffsOn(
  db: Db,
  toId: string,
  c: { accountingDate: string; recordedAt: string; reason: string },
) {
  for (const w of writeOffsOf(db, toId))
    if (w.undoneOn === null) undoWriteOffRecord(db, w.id, c);
}
