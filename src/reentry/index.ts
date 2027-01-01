// Entering records again after a Restore (spec section 11, decision in
// .scratch/mhizha-v1/issues/28-re-entering-records-after-a-restore.md).
//
// Every number issued after the Backup is accounted for: entered again under
// that number on the day it was first issued (Documents' newReentry, a
// Payment's or Refund's `reentry`), or marked Lost with a reason. A Lost
// number stays used and carries no money; it can be undone to enter it again.
// The Review shows one item per type until every number is dealt with.
import type { Db } from "../db";
import { InputError } from "../core";
import { todayAt } from "../dates";
import type { DocumentType } from "../numbers";
import {
  draftFor,
  issuedUnder,
  lostRecord,
  lostRecords,
  missingNumbers,
  reentryProblems,
  type LostRecord,
  type MissingNumber,
} from "./records";

export { DETAILS_LOST, missingNumbers, type MissingNumber } from "./records";

/** Invoices are suggested first, then Receipts. */
const ORDER: DocumentType[] = ["INV", "REC", "REF", "QUO"];

export type NumberState =
  | { kind: "missing" }
  | { kind: "draft"; draftId: string }
  | { kind: "entered"; documentId: string }
  | { kind: "lost"; reason: string };

export type MissingGroup = {
  type: DocumentType;
  /** "INV-0045 to INV-0047 were issued after your last Backup." */
  sentence: string;
  numbers: (MissingNumber & { state: NumberState })[];
};

export type LostNumber = Omit<LostRecord, "id">;

/** "INV-0045", "INV-0045 to INV-0047", "INV-0045 to INV-0047 and INV-0050". */
function runs(numbers: readonly MissingNumber[]): string {
  const parts: string[] = [];
  let i = 0;
  while (i < numbers.length) {
    let j = i;
    while (
      j + 1 < numbers.length &&
      numbers[j + 1]!.number === numbers[j]!.number + 1
    )
      j++;
    parts.push(
      i === j
        ? numbers[i]!.printed
        : `${numbers[i]!.printed} to ${numbers[j]!.printed}`,
    );
    i = j + 1;
  }
  return parts.length <= 1
    ? (parts[0] ?? "")
    : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

export function reentry(db: Db, clock: () => number) {
  function stateOf(m: MissingNumber): NumberState {
    const doc = issuedUnder(db, m.type, m.number);
    if (doc) return { kind: "entered", documentId: doc };
    const lost = lostRecord(db, m.type, m.number);
    if (lost) return { kind: "lost", reason: lost.reason };
    const draft = draftFor(db, m.type, m.number);
    return draft ? { kind: "draft", draftId: draft } : { kind: "missing" };
  }

  return {
    /** One group per type with a number not yet entered again or Lost, Invoices first, then Receipts. */
    open(): MissingGroup[] {
      const all = missingNumbers(db);
      return ORDER.flatMap((type) => {
        const numbers = all
          .filter((m) => m.type === type)
          .sort((a, b) => a.number - b.number)
          .map((m) => ({ ...m, state: stateOf(m) }));
        if (
          !numbers.some(
            (n) => n.state.kind === "missing" || n.state.kind === "draft",
          )
        )
          return [];
        const verb = numbers.length === 1 ? "was" : "were";
        return [
          {
            type,
            sentence: `${runs(numbers)} ${verb} issued after your last Backup.`,
            numbers,
          },
        ];
      });
    },

    /** Marks a number Lost: it stays used, carries no money, and needs a reason. */
    markLost(type: DocumentType, number: number, reason: string) {
      db.transaction(() => {
        const problems = reentryProblems(db, type, number, null);
        if (problems.number) throw new InputError({ number: problems.number });
        const m = missingNumbers(db).find(
          (x) => x.type === type && x.number === number,
        )!;
        if (draftFor(db, type, number))
          throw new InputError({
            number: `A Draft for ${m.printed} is started. Delete it first.`,
          });
        if (reason.trim() === "")
          throw new InputError({
            reason: `Say why ${m.printed} can not be entered again.`,
          });
        db.insert("lost_number", {
          type,
          number,
          printed_number: m.printed,
          reason: reason.trim(),
          lost_on: todayAt(clock()),
        });
      });
    },

    /** Undoes Lost, so the number can be entered again. */
    undoLost(type: DocumentType, number: number) {
      const lost = lostRecord(db, type, number);
      if (!lost)
        throw new InputError({ number: "That number is not marked Lost." });
      db.update("lost_number", lost.id, { undone_on: todayAt(clock()) });
    },

    /** A number issued after a Backup, with the days it can be dated; null when it is not one. */
    number: (type: DocumentType, number: number): MissingNumber | null =>
      missingNumbers(db).find((m) => m.type === type && m.number === number) ??
      null,

    /** Every number standing Lost, by type and number. */
    lost(): LostNumber[] {
      return lostRecords(db).map(({ id: _id, ...x }) => x);
    },
  };
}

export type Reentry = ReturnType<typeof reentry>;
