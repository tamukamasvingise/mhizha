// Document numbers: the four Document types, their starting numbers, the
// next number and how a number prints ("INV-0046"). Plain TypeScript over `Db`.
import type { Db } from "../db";
import { InputError } from "../core";

export type DocumentType = "QUO" | "INV" | "REC" | "REF";

export type DocumentCounter = {
  type: DocumentType;
  prefix: string;
  startingNumber: number;
  lastNumber: number | null;
  /** The number the next Document of this type gets. */
  next: number;
  /** True once the first Document of this type is Issued. */
  locked: boolean;
};

/** The one map from a type's code to its glossary name: "Invoice", "Invoices". */
export const DOCUMENT_TYPES: Record<
  DocumentType,
  { name: string; plural: string }
> = {
  QUO: { name: "Quotation", plural: "Quotations" },
  INV: { name: "Invoice", plural: "Invoices" },
  REC: { name: "Receipt", plural: "Receipts" },
  REF: { name: "Refund", plural: "Refunds" },
};

const ORDER: readonly DocumentType[] = ["QUO", "INV", "REC", "REF"];
export const MAX_STARTING_NUMBER = 999999;

/** A printed number: prefix, then at least four digits ("INV-0046"). */
export function formatNumber(prefix: string, n: number): string {
  return `${prefix}-${String(n).padStart(4, "0")}`;
}

export type Numbers = ReturnType<typeof numbers>;

export function numbers(db: Db) {
  function counters(): DocumentCounter[] {
    return db
      .all(
        "SELECT type, prefix, starting_number, last_number FROM document_counter",
      )
      .map((r) => {
        const startingNumber = Number(r.starting_number);
        const lastNumber = r.last_number == null ? null : Number(r.last_number);
        return {
          type: r.type as DocumentType,
          prefix: String(r.prefix),
          startingNumber,
          lastNumber,
          next: lastNumber == null ? startingNumber : lastNumber + 1,
          locked: lastNumber != null,
        };
      })
      .sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type));
  }

  function counter(type: DocumentType): DocumentCounter {
    const c = counters().find((x) => x.type === type);
    if (!c) throw new InputError({ number: "No such Document type." });
    return c;
  }

  const idOf = (type: DocumentType) =>
    String(
      db.get("SELECT id FROM document_counter WHERE type = ?", [type])!.id,
    );

  return {
    /** The four types in order (Quotations, Invoices, Receipts, Refunds) with their numbers. */
    counters,

    /** The number the next Document of this type gets. */
    next: (type: DocumentType): number => counter(type).next,

    /** How number `n` of this type prints: "INV-0045". */
    printed: (type: DocumentType, n: number): string =>
      formatNumber(counter(type).prefix, n),

    /** The number the first Document of this type will get, while none is Issued; null after. */
    firstIssued(type: DocumentType): string | null {
      const c = counter(type);
      return c.locked ? null : formatNumber(c.prefix, c.startingNumber);
    },

    /** True once any Document has been Issued. */
    anyIssued: (): boolean => counters().some((c) => c.locked),

    /** Changes the number the first Document of this type gets. Fixed once one is Issued. */
    setStart(type: DocumentType, n: number): void {
      if (!Number.isInteger(n) || n < 1 || n > MAX_STARTING_NUMBER)
        throw new InputError({
          number: `Enter a whole number from 1 to ${MAX_STARTING_NUMBER}.`,
        });
      if (counter(type).locked)
        throw new InputError({
          number: `${DOCUMENT_TYPES[type].plural} have been issued, so their numbers can no longer change.`,
        });
      db.update("document_counter", idOf(type), { starting_number: n });
    },

    /** Uses up the next number of this type, as issuing does, and returns it. */
    take(type: DocumentType): number {
      const n = counter(type).next;
      db.update("document_counter", idOf(type), { last_number: n });
      return n;
    },

    /** After a Restore: numbers up to `last` were issued after the Backup, so the next is the one after. */
    skipTo(type: DocumentType, last: number, at: string): void {
      db.run(
        "UPDATE document_counter SET last_number = ?, changed_at = ?, change_count = change_count + 1 WHERE type = ?",
        [last, at, type],
      );
    },
  };
}
