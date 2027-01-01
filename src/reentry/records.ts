// Low-level reads for entering records again after a Restore (spec section
// 11): which numbers were issued after a Backup, and whether each is entered
// again or Lost. Documents, Payments and Refunds import only this file (no
// cycles).
import { isAccountingDate } from "../core";
import type { Db } from "../db";
import { type PlainDate, shortDate } from "../dates";
import { formatNumber, type DocumentType } from "../numbers";

/** One number issued after a Backup, from a Restore, and the days it can be dated. */
export type MissingNumber = {
  type: DocumentType;
  number: number;
  /** "INV-0045" */
  printed: string;
  /** The Backup's date: the earliest day it can be dated. */
  from: PlainDate;
  /** The Restore's date: the latest day it can be dated. */
  to: PlainDate;
};

export type LostRecord = {
  id: string;
  type: DocumentType;
  number: number;
  printed: string;
  reason: string;
  lostOn: PlainDate;
};

/** Every number issued after a Backup and named at a Restore, in order of type and number. A number named twice keeps its latest Restore. */
export function missingNumbers(db: Db): MissingNumber[] {
  const out = new Map<string, MissingNumber>();
  for (const r of db.all(
    `SELECT m.type, m.prefix, m.first_number, m.last_number, r.backup_date, r.restore_date FROM restore_missing m
     JOIN restore r ON r.id = m.restore_id ORDER BY r.restored_at, m.rowid`,
  )) {
    for (let n = Number(r.first_number); n <= Number(r.last_number); n++) {
      const type = r.type as DocumentType;
      out.set(`${type}:${n}`, {
        type,
        number: n,
        printed: formatNumber(String(r.prefix), n),
        from: String(r.backup_date),
        to: String(r.restore_date),
      });
    }
  }
  return [...out.values()];
}

export function missingNumber(
  db: Db,
  type: DocumentType,
  number: number,
): MissingNumber | null {
  return (
    missingNumbers(db).find((m) => m.type === type && m.number === number) ??
    null
  );
}

/** The Issued Document under the number (its first version), or null. */
export function issuedUnder(
  db: Db,
  type: DocumentType,
  number: number,
): string | null {
  const r = db.get(
    "SELECT id FROM document WHERE type = ? AND number = ? ORDER BY revision LIMIT 1",
    [type, number],
  );
  return r ? String(r.id) : null;
}

/** The Draft started to enter the number again, or null. */
export function draftFor(
  db: Db,
  type: DocumentType,
  number: number,
): string | null {
  const r = db.get(
    "SELECT id FROM document WHERE type = ? AND reentry_number = ? AND number IS NULL AND deleted_at IS NULL",
    [type, number],
  );
  return r ? String(r.id) : null;
}

/** The standing Lost record of the number, or null. */
export function lostRecord(
  db: Db,
  type: DocumentType,
  number: number,
): LostRecord | null {
  const r = db.get(
    "SELECT * FROM lost_number WHERE type = ? AND number = ? AND undone_on IS NULL",
    [type, number],
  );
  return r ? lostOf(r) : null;
}

export function lostRecords(db: Db): LostRecord[] {
  return db
    .all(
      "SELECT * FROM lost_number WHERE undone_on IS NULL ORDER BY type, number",
    )
    .map(lostOf);
}

function lostOf(r: Record<string, unknown>): LostRecord {
  return {
    id: String(r.id),
    type: r.type as DocumentType,
    number: Number(r.number),
    printed: String(r.printed_number),
    reason: String(r.reason),
    lostOn: String(r.lost_on),
  };
}

/** "between 26 Nov 2026 (your last Backup) and 3 Dec 2026 (the Restore)" */
export const dateRange = (m: MissingNumber) =>
  `between ${shortDate(m.from)} (your last Backup) and ${shortDate(m.to)} (the Restore)`;

/**
 * Why a Document can't be entered again under the number on that day, by
 * field ('number', 'issueDate'): the number must be one issued after a Backup,
 * not entered or Lost, and the day between the Backup and the Restore.
 */
export function reentryProblems(
  db: Db,
  type: DocumentType,
  number: number,
  issueDate: string | null,
): Record<string, string> {
  const m = missingNumber(db, type, number);
  if (!m)
    return { number: "That number was not issued after your last Backup." };
  if (issuedUnder(db, type, number))
    return { number: `${m.printed} is entered already.` };
  if (lostRecord(db, type, number))
    return {
      number: `${m.printed} is marked Lost. Undo that first, then enter it again.`,
    };
  if (issueDate === null || !isAccountingDate(issueDate))
    return {
      issueDate: `Enter the day ${m.printed} was first issued, ${dateRange(m)}.`,
    };
  if (issueDate < m.from || issueDate > m.to)
    return {
      issueDate: `${m.printed} was issued ${dateRange(m)}. Pick a day in that time.`,
    };
  return {};
}

/** The one line of a Document entered again with no copy left, at its real total. */
export const DETAILS_LOST = "Details lost after a Restore";
