// Cancel, Cancel and replace, and Write-off (spec sections 6 and 9), plain
// TypeScript over the records, free of React. Screens use
// `corrections(useDb(), Date.now)`.
//
// A Cancel needs a reason and counts on the day it is made: each entry it
// undoes gets its exact reverse, dated that day, and each allocation its
// reversing allocation. Nothing is changed or erased; the Document stays,
// marked Cancelled, and its number is never used again.
//
// - An Invoice: its Write-offs are undone; its "Deposit applied" and "Credit
//   applied" Receipts are Cancelled, so that money goes back to the Deposit or
//   Credit it came from; money its Payments put on it becomes Credit (the
//   Payments and their Receipts stay); then its own entry is reversed.
// - A money Receipt: its Payment is Cancelled and the Invoices it paid are
//   owed again. Refused while the Deposit or Credit it brought in has been
//   used or refunded, or while an Invoice it paid is written off; the app
//   lists what to undo first. A Deposit of it moved to Credit, and not used,
//   is taken back from the Credit.
// - A "Deposit applied" or "Credit applied" Receipt: only that application is
//   released.
// - A Refund: the money goes back to the Deposit or Credit it came from (to
//   Credit when the Quotation no longer takes a Deposit).
// - A Quotation: as Documents does it.
//
// A Write-off closes the remainder of an Invoice or Opening balance item owed
// with a reason: Bad debts / Customers owe. It can be undone, must be undone
// before later money is applied, and is reversed if its Invoice is Cancelled.
import {
  formatUsd,
  InputError,
  LedgerError,
  postings,
  type Cents,
} from "../core";
import type { Db, Row } from "../db";
import { documents } from "../documents";
import { lastRecordedAt, postEntry, reverseEntry } from "../ledger";
import { receiptName } from "../documents/receipts";
import { appliedTo } from "../ledger/allocations";
import { creditHeld } from "../documents/credit";
import {
  LIVE,
  moveDepositToCredit,
  quotationFamily,
} from "../documents/deposits";
import { longDateTime, todayAt } from "../dates";
import { DOCUMENT_TYPES, type DocumentType } from "../numbers";
import {
  isCancelled,
  undoWriteOffRecord,
  undoWriteOffsOn,
  writeOffsOf,
  writtenOff,
} from "../ledger/corrections";

/** Something to undo before a Cancel can go ahead, and the Document to open to undo it. */
export type Blocker = { text: string; documentId: string | null };

/** What a Cancel would do, in sentences, or what stops it. */
export type CancelCheck = {
  /** "INV-0001" */
  number: string;
  kind:
    "invoice" | "quotation" | "money-receipt" | "applied-receipt" | "refund";
  blockers: Blocker[];
  effects: string[];
};

/** What a replacement Draft can take back of the money its Cancelled Invoice released. */
export type Replacement = {
  replacesId: string;
  replaces: string;
  /** What the Cancel gave back to the Customer's Credit and to the Deposit on its Quotation. */
  releasedCredit: Cents;
  releasedDeposit: Cents;
  /** The Credit the Customer holds now. */
  creditHeld: Cents;
};

export const WRITE_OFF_SOURCE = "write-off";

export function corrections(db: Db, clock: () => number) {
  const docs = documents(db, clock);
  const today = () => todayAt(clock());
  const correction = (reason: string) => ({
    accountingDate: today(),
    recordedAt: new Date(clock()).toISOString(),
    reason,
  });

  function clockProblem(): string | null {
    const last = lastRecordedAt(db);
    return last !== null && new Date(clock()).toISOString() < last
      ? `The phone's clock is earlier than your last record (${longDateTime(last)}). Set the phone's date and time right, then save.`
      : null;
  }

  function issuedRow(id: string): Row {
    const r = db.get(
      "SELECT * FROM document WHERE id = ? AND number IS NOT NULL AND deleted_at IS NULL",
      [id],
    );
    if (!r) throw new Error(`No Issued Document ${id}`);
    return r;
  }

  const numberOf = (id: string): string =>
    String(
      db.get("SELECT printed_number FROM document WHERE id = ?", [id])
        ?.printed_number ?? "",
    );

  /** The live allocations matching a condition, oldest first. */
  const live = (where: string, params: readonly string[]): Row[] =>
    db.all(
      `SELECT a.* FROM allocation a WHERE ${where} AND ${LIVE("a")} ORDER BY a.rowid`,
      params,
    );

  function reverseAllocation(a: Row, entryId: string) {
    db.insert("allocation", {
      journal_entry_id: entryId,
      from_kind: String(a.from_kind),
      from_id: String(a.from_id),
      to_kind: String(a.to_kind),
      to_id: String(a.to_id),
      amount: Number(a.amount),
      reverses_id: String(a.id),
    });
  }

  /** The entries a Document posted that still stand: not reversed and not themselves reversals. */
  const standingEntries = (sourceId: string): string[] =>
    db
      .all(
        `SELECT e.id FROM journal_entry e WHERE e.source_id = ? AND e.reverses_id IS NULL
         AND NOT EXISTS (SELECT 1 FROM journal_entry r WHERE r.reverses_id = e.id) ORDER BY e.rowid`,
        [sourceId],
      )
      .map((r) => String(r.id));

  /**
   * Reverses each entry, in an order the ledger accepts at every step (no
   * balance ever below nothing). Returns each entry's reversal.
   */
  function reverseAll(
    ids: readonly string[],
    reason: string,
  ): Map<string, string> {
    const done = new Map<string, string>();
    let rest = [...ids];
    while (rest.length > 0) {
      // reverseEntry checks only the balances it touches, and saves nothing when the ledger refuses it.
      let next: string | undefined;
      for (const id of rest) {
        try {
          done.set(id, reverseEntry(db, id, correction(reason)));
          next = id;
          break;
        } catch (e) {
          if (!(e instanceof LedgerError)) throw e;
        }
      }
      if (next === undefined)
        throw new InputError({
          reason: "This money has been used since. Undo that first.",
        });
      rest = rest.filter((x) => x !== next);
    }
    return done;
  }

  function cancelRecord(
    id: string,
    reason: string,
    released: { credit?: Cents; deposit?: Cents } = {},
  ) {
    db.insert("cancellation", {
      document_id: id,
      cancel_date: today(),
      reason: reason.trim(),
      released_credit: released.credit ?? 0,
      released_deposit: released.deposit ?? 0,
    });
  }

  function kindOf(r: Row): CancelCheck["kind"] {
    if (r.type !== "REC")
      return DOCUMENT_TYPES[r.type as DocumentType].name.toLowerCase() as
        "invoice" | "quotation" | "refund";
    return db.get("SELECT 1 AS x FROM payment WHERE receipt_id = ?", [
      String(r.id),
    ])
      ? "money-receipt"
      : "applied-receipt";
  }

  // --- Applied Receipts ---

  /** Releases a "Deposit applied" or "Credit applied" Receipt's application. Returns what went back to Deposits and to Credit. */
  function releaseApplied(
    receiptId: string,
    reason: string,
  ): { deposit: Cents; credit: Cents } {
    const allocations = db.all(
      `SELECT a.* FROM allocation a JOIN journal_entry e ON e.id = a.journal_entry_id
       WHERE e.source_kind = 'receipt' AND e.source_id = ? AND a.to_kind = 'invoice' AND ${LIVE("a")} ORDER BY a.rowid`,
      [receiptId],
    );
    const reversed = reverseAll(standingEntries(receiptId), reason);
    const released = { deposit: 0, credit: 0 };
    for (const a of allocations) {
      reverseAllocation(
        a,
        reversed.get(String(a.journal_entry_id)) ?? [...reversed.values()][0]!,
      );
      if (a.from_kind === "deposit") released.deposit += Number(a.amount);
      else released.credit += Number(a.amount);
    }
    return released;
  }

  // --- Invoices ---

  function cancelInvoice(
    r: Row,
    reason: string,
  ): { credit: Cents; deposit: Cents } {
    const id = String(r.id);
    const number = String(r.printed_number);
    const because = `${number} was cancelled: ${reason.trim()}`;
    undoWriteOffsOn(db, id, correction(because));
    const released = { credit: 0, deposit: 0 };
    // Its applied Receipts are Cancelled: the Deposit or Credit goes back.
    const applied = db
      .all(
        `SELECT DISTINCT e.source_id FROM allocation a JOIN journal_entry e ON e.id = a.journal_entry_id
         WHERE a.to_kind = 'invoice' AND a.to_id = ? AND a.from_kind IN ('deposit', 'credit', 'opening-credit') AND ${LIVE("a")}`,
        [id],
      )
      .map((x) => String(x.source_id));
    for (const receipt of applied) {
      const back = releaseApplied(receipt, because);
      released.deposit += back.deposit;
      released.credit += back.credit;
      cancelRecord(receipt, `Its Invoice ${number} was cancelled.`);
    }
    // Money its Payments put on it becomes Credit; the Payments stay.
    for (const a of live(
      "a.to_kind = 'invoice' AND a.to_id = ? AND a.from_kind = 'payment'",
      [id],
    )) {
      const payment = db.get(
        "SELECT customer_id, receipt_id FROM payment WHERE id = ?",
        [String(a.from_id)],
      )!;
      const customerId = String(payment.customer_id);
      const amount = Number(a.amount);
      const entry = postEntry(db, {
        ...correction(because),
        source: { kind: "receipt", id: String(payment.receipt_id) },
        lines: postings.paidToCredit({ customerId, amount }),
      });
      reverseAllocation(a, entry);
      db.insert("allocation", {
        journal_entry_id: entry,
        from_kind: "payment",
        from_id: String(a.from_id),
        to_kind: "credit",
        to_id: customerId,
        amount,
      });
      released.credit += amount;
    }
    reverseAll(standingEntries(id), reason.trim());
    return released;
  }

  // --- Money Receipts ---

  /** The uses of Credit that came from one lot, as things to undo. */
  function creditUses(lotId: string, what: string): Blocker[] {
    return db
      .all(
        `SELECT a.to_kind, a.to_id, a.amount, e.source_id FROM allocation a JOIN journal_entry e ON e.id = a.journal_entry_id
         WHERE a.from_kind = 'credit' AND a.from_id = ? AND ${LIVE("a")} ORDER BY a.rowid`,
        [lotId],
      )
      .map((u) => {
        const by = String(u.source_id);
        const amount = formatUsd(Number(u.amount));
        return u.to_kind === "refund"
          ? {
              text: `${numberOf(by)} refunded ${amount} of ${what}. Cancel ${numberOf(by)} first.`,
              documentId: by,
            }
          : {
              text: `${numberOf(by)} applied ${amount} of ${what} to ${numberOf(String(u.to_id))}. Cancel ${numberOf(by)} first.`,
              documentId: by,
            };
      });
  }

  /** What stops a money Receipt being Cancelled: uses of the money it brought in, and Write-offs on what it paid. */
  function paymentBlockers(payment: Row): Blocker[] {
    const out: Blocker[] = [];
    for (const a of live("a.from_kind = 'payment' AND a.from_id = ?", [
      String(payment.id),
    ])) {
      const to = String(a.to_id);
      if (a.to_kind === "invoice" || a.to_kind === "opening-balance") {
        if (writtenOff(db, to) > 0) {
          const name =
            a.to_kind === "invoice"
              ? numberOf(to)
              : `The ${receiptName({ oldNumber: String(db.get("SELECT old_number FROM opening_balance_item WHERE id = ?", [to])!.old_number) }).replace(/^O/, "o")}`;
          out.push({
            text: `${name} is written off. Undo the Write-off first.`,
            documentId: a.to_kind === "invoice" ? to : null,
          });
        }
      } else if (a.to_kind === "quotation") {
        const deposit = `the Deposit on ${numberOf(to)}`;
        for (const u of db.all(
          `SELECT u.id, u.to_kind, u.to_id, u.amount, e.source_id FROM allocation u JOIN journal_entry e ON e.id = u.journal_entry_id
           WHERE u.from_kind = 'deposit' AND u.from_id = ? AND ${LIVE("u")} ORDER BY u.rowid`,
          [String(a.id)],
        )) {
          const by = String(u.source_id);
          const amount = formatUsd(Number(u.amount));
          if (u.to_kind === "credit")
            out.push(
              ...creditUses(String(u.id), `${deposit}, moved to Credit,`),
            );
          else if (u.to_kind === "refund")
            out.push({
              text: `${numberOf(by)} refunded ${amount} of ${deposit}. Cancel ${numberOf(by)} first.`,
              documentId: by,
            });
          else
            out.push({
              text: `${numberOf(by)} applied ${amount} of ${deposit} to ${numberOf(String(u.to_id))}. Cancel ${numberOf(by)} first.`,
              documentId: by,
            });
        }
      } else if (a.to_kind === "credit")
        out.push(...creditUses(String(a.id), "the Credit from this Payment"));
    }
    return out;
  }

  function cancelMoneyReceipt(receiptId: string, payment: Row, reason: string) {
    const blockers = paymentBlockers(payment);
    if (blockers.length > 0)
      throw new InputError({
        uses: `Undo these first: ${blockers.map((b) => b.text).join(" ")}`,
      });
    const customerId = String(payment.customer_id);
    const entries = standingEntries(receiptId);
    const allocations = live("a.from_kind = 'payment' AND a.from_id = ?", [
      String(payment.id),
    ]);
    // A Deposit of it moved to Credit, and not used: taken back from the Credit first.
    for (const lot of allocations.filter((a) => a.to_kind === "quotation")) {
      for (const moved of live(
        "a.from_kind = 'deposit' AND a.from_id = ? AND a.to_kind = 'credit'",
        [String(lot.id)],
      )) {
        const entry = postEntry(db, {
          ...correction(reason.trim()),
          source: { kind: "receipt", id: receiptId },
          lines: postings.creditToDeposit({
            customerId,
            amount: Number(moved.amount),
          }),
        });
        reverseAllocation(moved, entry);
      }
    }
    const reversed = reverseAll(entries, reason.trim());
    const any = [...reversed.values()][0]!;
    for (const a of allocations)
      reverseAllocation(a, reversed.get(String(a.journal_entry_id)) ?? any);
  }

  // --- Refunds ---

  function cancelRefund(r: Row, reason: string) {
    const id = String(r.id);
    const refund = db.get("SELECT * FROM refund WHERE document_id = ?", [id])!;
    const allocations = live("a.to_kind = 'refund' AND a.to_id = ?", [id]);
    const reversed = reverseAll(standingEntries(id), reason.trim());
    const any = [...reversed.values()][0]!;
    for (const a of allocations)
      reverseAllocation(a, reversed.get(String(a.journal_entry_id)) ?? any);
    if (refund.from_kind === "deposit") {
      // The Deposit goes back to its Quotation; to Credit when that no longer takes a Deposit.
      const family = quotationFamily(db, String(refund.quotation_id));
      const latest = db.get(
        `SELECT id FROM document WHERE id IN (${family.map(() => "?").join(", ")}) ORDER BY revision DESC LIMIT 1`,
        family,
      )!;
      if (docs.quotation(String(latest.id)).status !== "accepted")
        moveDepositToCredit(db, String(latest.id), clock(), today());
    }
  }

  // --- Write-offs ---

  /** An Issued Invoice not Cancelled, or an Opening balance item owed not Cancelled: what is owed on it and its name. */
  function owedOn(toId: string): {
    kind: "invoice" | "opening-balance";
    customerId: string;
    name: string;
    owed: Cents;
  } | null {
    const inv = db.get(
      `SELECT * FROM document WHERE id = ? AND type = 'INV' AND number IS NOT NULL AND deleted_at IS NULL
       AND id NOT IN (SELECT document_id FROM cancellation)`,
      [toId],
    );
    if (inv) {
      return {
        kind: "invoice",
        customerId: String(inv.customer_id),
        name: String(inv.printed_number),
        owed: Number(inv.total) - appliedTo(db, toId) - writtenOff(db, toId),
      };
    }
    const o = db.get(
      "SELECT * FROM opening_balance_item WHERE id = ? AND kind = 'owed' AND cancelled_on IS NULL",
      [toId],
    );
    if (o) {
      return {
        kind: "opening-balance",
        customerId: String(o.customer_id),
        name: receiptName({ oldNumber: String(o.old_number) }),
        owed: Number(o.amount) - appliedTo(db, toId) - writtenOff(db, toId),
      };
    }
    return null;
  }

  return {
    /** What Cancelling an Issued Document would do, or what must be undone first. */
    cancelCheck(id: string): CancelCheck {
      const r = issuedRow(id);
      const number = String(r.printed_number);
      const kind = kindOf(r);
      const blockers: Blocker[] = [];
      const effects: string[] = [];
      if (kind === "invoice") {
        const paid = appliedTo(db, id);
        const off = writtenOff(db, id);
        if (paid > 0)
          effects.push(
            `${formatUsd(paid)} paid or applied on it goes back to the Deposit it came from, or to the Customer's Credit. Its Payments and their Receipts stay.`,
          );
        else effects.push("Nothing has been paid on it, so no money moves.");
        if (off > 0)
          effects.push(`Its Write-off of ${formatUsd(off)} is undone.`);
      } else if (kind === "quotation") {
        const held = docs.quotation(id).depositHeld;
        const n = docs
          .quotation(id)
          .invoices.filter((i) => !i.draft && i.status !== "cancelled").length;
        if (n > 0)
          blockers.push({
            text: `${number} has ${n === 1 ? "an Invoice" : `${n} Invoices`} from it. Cancel ${n === 1 ? "that Invoice" : "them"} first.`,
            documentId: null,
          });
        effects.push(
          held > 0
            ? `The ${formatUsd(held)} Deposit on it moves to the Customer's Credit.`
            : "It stays in your records, marked Cancelled.",
        );
      } else if (kind === "money-receipt") {
        const payment = db.get("SELECT * FROM payment WHERE receipt_id = ?", [
          id,
        ])!;
        blockers.push(...paymentBlockers(payment));
        effects.push(
          "Its Payment is cancelled, and what it paid is owed again. Any Deposit or Credit it brought in is taken back.",
        );
      } else if (kind === "applied-receipt") {
        effects.push(
          "Only this use of the Deposit or Credit is undone: the money goes back to be held for the Customer, and the Invoice is owed again.",
        );
      } else {
        effects.push(
          "The money goes back to the Deposit or Credit it was paid back from.",
        );
      }
      const already =
        kind === "quotation"
          ? docs.quotation(id).status === "cancelled"
          : isCancelled(db, id);
      if (already)
        blockers.unshift({
          text: `${number} is already Cancelled.`,
          documentId: null,
        });
      return { number, kind, blockers, effects };
    },

    /**
     * Cancels an Issued Document with a reason, on today's date, in one save.
     * Throws InputError, saving nothing, when it can't be Cancelled now.
     */
    cancel(id: string, reason: string) {
      db.transaction(() => {
        const r = issuedRow(id);
        const kind = kindOf(r);
        if (kind === "quotation") return docs.cancelQuotation(id, reason);
        const number = String(r.printed_number);
        if (isCancelled(db, id))
          throw new InputError({ reason: `${number} is already Cancelled.` });
        if (reason.trim() === "")
          throw new InputError({ reason: "Say why it is cancelled." });
        const clockIsWrong = clockProblem();
        if (clockIsWrong) throw new InputError({ clock: clockIsWrong });
        if (kind === "invoice")
          cancelRecord(id, reason, cancelInvoice(r, reason));
        else if (kind === "money-receipt") {
          cancelMoneyReceipt(
            id,
            db.get("SELECT * FROM payment WHERE receipt_id = ?", [id])!,
            reason,
          );
          cancelRecord(id, reason);
        } else if (kind === "applied-receipt") {
          releaseApplied(id, reason.trim());
          cancelRecord(id, reason);
        } else {
          cancelRefund(r, reason);
          cancelRecord(id, reason);
        }
      });
    },

    /**
     * Cancels an Invoice and opens a Draft copy to replace it: the same
     * Customer, Job, Quotation, lines, Discount and Order No. Returns the Draft's id.
     */
    cancelAndReplace(id: string, reason: string): string {
      return db.transaction(() => {
        const r = issuedRow(id);
        if (r.type !== "INV")
          throw new Error("Only an Invoice is Cancelled and replaced");
        this.cancel(id, reason);
        const due =
          r.due_date == null ||
          String(r.due_date) <= today() ||
          String(r.due_date) === String(r.issue_date)
            ? null
            : String(r.due_date);
        const draft = db.insert("document", {
          type: "INV",
          customer_id: String(r.customer_id),
          job_id: r.job_id == null ? null : String(r.job_id),
          quotation_id: r.quotation_id == null ? null : String(r.quotation_id),
          replaces_id: id,
          discount_kind:
            r.discount_kind == null ? null : String(r.discount_kind),
          discount_value:
            r.discount_value == null ? null : Number(r.discount_value),
          order_no: String(r.order_no),
          due_date: due,
        });
        db.all(
          "SELECT * FROM document_line WHERE document_id = ? AND deleted_at IS NULL ORDER BY position",
          [id],
        ).forEach((l, i) =>
          db.insert("document_line", {
            document_id: draft,
            position: i + 1,
            price_list_item_id:
              l.price_list_item_id == null
                ? null
                : String(l.price_list_item_id),
            description: String(l.description),
            unit: String(l.unit),
            quantity: Number(l.quantity),
            unit_price: Number(l.unit_price),
            amount: Number(l.amount),
          }),
        );
        return draft;
      });
    },

    /** For a Draft made by Cancel and replace: what its Cancelled Invoice released, to suggest at issue. Null for any other Draft. */
    replacement(draftId: string): Replacement | null {
      const r = db.get(
        "SELECT customer_id, replaces_id FROM document WHERE id = ?",
        [draftId],
      );
      if (!r || r.replaces_id == null) return null;
      const c = db.get(
        "SELECT released_credit, released_deposit FROM cancellation WHERE document_id = ?",
        [String(r.replaces_id)],
      );
      return {
        replacesId: String(r.replaces_id),
        replaces: numberOf(String(r.replaces_id)),
        releasedCredit: Number(c?.released_credit ?? 0),
        releasedDeposit: Number(c?.released_deposit ?? 0),
        creditHeld: creditHeld(db, String(r.customer_id)),
      };
    },

    /** What is owed on an Invoice or Opening balance item that a Write-off would close. */
    writeOffAmount(toId: string): Cents {
      return Math.max(0, owedOn(toId)?.owed ?? 0);
    },

    /**
     * Writes off what is still owed on an Issued Invoice or an Opening balance
     * item owed, with a reason, dated today: Bad debts / Customers owe. Throws
     * InputError, saving nothing. Returns the Write-off's id.
     */
    writeOff(toId: string, reason: string): string {
      return db.transaction(() => {
        const target = owedOn(toId);
        if (!target)
          throw new InputError({
            reason:
              "Only an Issued Invoice or an opening balance owed can be written off.",
          });
        if (target.owed <= 0)
          throw new InputError({
            reason: `Nothing is owed on ${target.name}.`,
          });
        if (reason.trim() === "")
          throw new InputError({ reason: "Say why it will never be paid." });
        const clockIsWrong = clockProblem();
        if (clockIsWrong) throw new InputError({ clock: clockIsWrong });
        const entry = postEntry(db, {
          ...correction(reason.trim()),
          source: { kind: WRITE_OFF_SOURCE, id: toId },
          lines: postings.writeOff({
            customerId: target.customerId,
            amount: target.owed,
          }),
        });
        return db.insert("write_off", {
          customer_id: target.customerId,
          to_kind: target.kind,
          to_id: toId,
          write_off_date: today(),
          amount: target.owed,
          reason: reason.trim(),
          journal_entry_id: entry,
        });
      });
    },

    /** Undoes a Write-off on today's date: what it closed is owed again. */
    undoWriteOff(writeOffId: string) {
      db.transaction(() => {
        const w = db.get("SELECT * FROM write_off WHERE id = ?", [writeOffId]);
        if (!w) throw new Error(`No Write-off ${writeOffId}`);
        if (w.undone_on != null)
          throw new InputError({
            writeOff: "This Write-off is already undone.",
          });
        const clockIsWrong = clockProblem();
        if (clockIsWrong) throw new InputError({ clock: clockIsWrong });
        undoWriteOffRecord(db, writeOffId, correction("Write-off undone"));
      });
    },

    /** Every Write-off of an Invoice or Opening balance item, undone ones too. */
    writeOffs: (toId: string) => writeOffsOf(db, toId),
  };
}

export type Corrections = ReturnType<typeof corrections>;
