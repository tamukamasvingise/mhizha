// The journal kept in the records (spec section 9). Every money event posts
// through `postEntry`, inside the same save as its Document: the core checks
// the entry against the running figures (kept by the records in the same
// save, so they never drift from the journal), then it is written. Entries are never
// changed or deleted; the database refuses both.
import {
  ACCOUNT,
  ACCOUNTS,
  checkEntry,
  reversalOf,
  type AccountCode,
  type Cents,
  type Entry,
  type EntryInput,
  type EntryLine,
  type Journal,
  type PostedSoFar,
} from "../core";
import type { Db } from "../db";
import { TIME_ZONE } from "../dates";

/** Every entry ever posted, oldest first, as the core reads them. */
export function readJournal(db: Db): Journal {
  const entries = new Map<string, Entry>();
  for (const r of db.all(
    "SELECT id, accounting_date, recorded_at, source_kind, source_id, reverses_id FROM journal_entry ORDER BY rowid",
  )) {
    const e: Entry = {
      id: String(r.id),
      accountingDate: String(r.accounting_date),
      recordedAt: String(r.recorded_at),
      source: { kind: String(r.source_kind), id: String(r.source_id) },
      lines: [],
    };
    if (r.reverses_id != null) e.reverses = String(r.reverses_id);
    entries.set(e.id, e);
  }
  for (const r of db.all(
    "SELECT journal_entry_id, account_code, customer_id, debit, credit FROM journal_line ORDER BY rowid",
  )) {
    const e = entries.get(String(r.journal_entry_id));
    if (!e) continue;
    const debit = Number(r.debit);
    const line = {
      account: String(r.account_code) as AccountCode,
      side: debit > 0 ? ("debit" as const) : ("credit" as const),
      amount: debit > 0 ? debit : Number(r.credit),
    };
    (e.lines as unknown[]).push(
      r.customer_id == null
        ? line
        : { ...line, customerId: String(r.customer_id) },
    );
  }
  return [...entries.values()];
}

/**
 * Posts one entry and returns its id. Throws LedgerError, saving nothing, if the core refuses it.
 * Call it inside the transaction that saves the Document or record the entry comes from.
 */
export function postEntry(
  db: Db,
  input: Omit<EntryInput, "id"> & { reason?: string; adjustment?: boolean },
): string {
  return db.transaction(() => {
    const id = db.insert("journal_entry", {
      accounting_date: input.accountingDate,
      recorded_at: input.recordedAt,
      time_zone: TIME_ZONE,
      source_kind: input.source.kind,
      source_id: input.source.id,
      reason: input.reason ?? "",
      adjustment: input.adjustment ? 1 : 0,
    });
    // The core refuses an entry that does not balance or takes a balance below nothing.
    checkEntry({ ...input, id }, postedSoFar(db, id));
    insertLines(db, id, input.lines);
    return id;
  });
}

/**
 * Puts an entry right by posting its exact reverse, dated the day of the
 * correction, with the reason. The original stays. Throws LedgerError, saving
 * nothing, if the core refuses it (already reversed, or its money is used).
 * Call it inside the transaction of the correction. Returns the new entry's id.
 */
export function reverseEntry(
  db: Db,
  entryId: string,
  correction: { accountingDate: string; recordedAt: string; reason: string },
): string {
  return db.transaction(() => {
    const original = readEntry(db, entryId);
    if (!original) throw new Error(`No journal entry ${entryId}`);
    const alreadyReversed =
      db.get("SELECT 1 AS y FROM journal_entry WHERE reverses_id = ?", [
        entryId,
      ]) != null;
    // The core refuses a second reverse, or one that takes a balance below nothing.
    const lines = reversalOf(original, alreadyReversed, {
      id: "correction",
      ...correction,
    }).lines;
    const id = db.insert("journal_entry", {
      accounting_date: correction.accountingDate,
      recorded_at: correction.recordedAt,
      time_zone: TIME_ZONE,
      source_kind: original.source.kind,
      source_id: original.source.id,
      reason: correction.reason,
      reverses_id: entryId,
      // A reverse of a hidden period-end adjustment is hidden too.
      adjustment: Number(
        db.get("SELECT adjustment FROM journal_entry WHERE id = ?", [entryId])
          ?.adjustment ?? 0,
      ),
    });
    checkEntry(
      { ...correction, id, source: original.source, reverses: entryId, lines },
      postedSoFar(db, id),
    );
    insertLines(db, id, lines);
    return id;
  });
}

function insertLines(db: Db, entryId: string, lines: readonly EntryLine[]) {
  for (const l of lines) {
    db.insert("journal_line", {
      journal_entry_id: entryId,
      account_code: l.account,
      customer_id: l.customerId ?? null,
      debit: l.side === "debit" ? l.amount : 0,
      credit: l.side === "credit" ? l.amount : 0,
    });
  }
}

/** One entry, read by its id, or undefined. */
function readEntry(db: Db, id: string): Entry | undefined {
  const r = db.get(
    "SELECT id, accounting_date, recorded_at, source_kind, source_id, reverses_id FROM journal_entry WHERE id = ?",
    [id],
  );
  if (!r) return undefined;
  const e: Entry = {
    id: String(r.id),
    accountingDate: String(r.accounting_date),
    recordedAt: String(r.recorded_at),
    source: { kind: String(r.source_kind), id: String(r.source_id) },
    lines: db
      .all(
        "SELECT account_code, customer_id, debit, credit FROM journal_line WHERE journal_entry_id = ? ORDER BY rowid",
        [id],
      )
      .map((l) => {
        const debit = Number(l.debit);
        const line: EntryLine = {
          account: String(l.account_code) as AccountCode,
          side: debit > 0 ? "debit" : "credit",
          amount: debit > 0 ? debit : Number(l.credit),
        };
        return l.customer_id == null
          ? line
          : { ...line, customerId: String(l.customer_id) };
      }),
  };
  if (r.reverses_id != null) e.reverses = String(r.reverses_id);
  return e;
}

/** What the core needs to check a new entry, from the running figures. `newId` is the entry being posted. */
function postedSoFar(db: Db, newId: string): PostedSoFar {
  return {
    // Ids come from the records and are unique there; only the new entry has its id.
    idUsed: (id) =>
      id !== newId &&
      db.get("SELECT 1 AS y FROM journal_entry WHERE id = ?", [id]) != null,
    balance: (account, customerId) => balanceOf(db, account, { customerId }),
  };
}

/**
 * The balance of an account on its normal side (a debit account counts debits
 * as positive), for one Customer or for all, from the running figures.
 */
export function balanceOf(
  db: Db,
  account: AccountCode,
  options: { customerId?: string } = {},
): Cents {
  const r = db.get(
    `SELECT coalesce(sum(balance), 0) AS n FROM ledger_balance
     WHERE account_code = ? ${options.customerId === undefined ? "" : "AND customer_key = ?"}`,
    options.customerId === undefined
      ? [account]
      : [account, options.customerId],
  );
  const debitLessCredit = Number(r?.n ?? 0);
  return ACCOUNTS[account].normal === "debit"
    ? debitLessCredit
    : 0 - debitLessCredit;
}

/** What one Customer owes, from the ledger. */
export const customerOwes = (db: Db, customerId: string): Cents =>
  balanceOf(db, ACCOUNT.customersOwe, { customerId });

/** What the Business holds for one Customer, from the ledger: Deposits and Credit, never set off against debt. */
export const customerHeld = (
  db: Db,
  customerId: string,
): { deposits: Cents; credit: Cents } => ({
  deposits: balanceOf(db, ACCOUNT.depositsHeld, { customerId }),
  credit: balanceOf(db, ACCOUNT.creditHeld, { customerId }),
});

/** What all Customers owe together: the "Customers owe you" figure. */
export const totalOwed = (db: Db): Cents => balanceOf(db, ACCOUNT.customersOwe);

/** The recorded time of the latest entry, UTC, or null before the first. */
export function lastRecordedAt(db: Db): string | null {
  const r = db.get("SELECT max(recorded_at) AS t FROM journal_entry");
  return r?.t == null ? null : String(r.t);
}
