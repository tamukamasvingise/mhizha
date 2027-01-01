// The Opening balance parts' rules for what the User types: each reader takes
// the typed text and returns the values to save or the problems to show. Plain
// TypeScript, free of React.
import {
  amountText,
  done,
  parseUsd,
  type Cents,
  refusal,
  refused,
  type Problems,
  type Read,
} from "../core";
import type { Db } from "../db";
import { customerProblems, type CustomerDetails } from "../people";
import {
  salesBeforeStart,
  setSalesBeforeStart,
  type OpeningInput,
  type OpeningKind,
} from ".";

/** An Opening balance item's fields as typed on Add opening balance. The date is '' for none, the Job '' for none. */
export type OpeningTexts = {
  kind: OpeningKind;
  amount: string;
  oldNumber: string;
  oldDate: string;
  note: string;
  jobId: string;
};

/** The item to add, for its Customer. A new Customer typed on the sheet needs a name and a phone, as on the Customer form. */
export function openingFrom(
  texts: OpeningTexts,
  newCustomer: CustomerDetails | null,
): Read<Omit<OpeningInput, "customerId">> {
  const parsed = parseUsd(texts.amount);
  const problems: Problems = {};
  if (!parsed.ok)
    problems.amount =
      texts.amount.trim() === ""
        ? "Enter the amount, more than US$0.00."
        : parsed.message;
  if (newCustomer) Object.assign(problems, customerProblems(newCustomer));
  if (!parsed.ok || Object.keys(problems).length) return refused(problems);
  const { kind, oldNumber, note } = texts;
  return done({
    kind,
    oldNumber,
    oldDate: texts.oldDate || null,
    amount: parsed.cents,
    note,
    jobId: texts.jobId || null,
  });
}

/** What the sales form starts with: each month before the Start date, in dollars, or empty. */
export function salesTexts(db: Db): Record<string, string> {
  return Object.fromEntries(
    salesBeforeStart(db).map((m) => [
      m.month,
      m.amount === null ? "" : amountText(m.amount),
    ]),
  );
}

/** Saves the sales typed in. Returns the problems by month; empty when saved. */
export function saveSalesTexts(
  db: Db,
  texts: Readonly<Record<string, string>>,
): Problems {
  const { totals, problems } = readMonthTotals(texts);
  if (Object.keys(problems).length) return problems;
  return refusal(() => setSalesBeforeStart(db, totals))?.problems ?? {};
}

/** True when no month before the Start date has a sales total. */
export function salesBlank(db: Db): boolean {
  return salesBeforeStart(db).every((m) => m.amount === null);
}

/** The monthly totals as typed: dollars, or empty for a blank month. Problems by month. */
function readMonthTotals(texts: Readonly<Record<string, string>>): {
  totals: Record<string, Cents | null>;
  problems: Record<string, string>;
} {
  const totals: Record<string, Cents | null> = {};
  const problems: Record<string, string> = {};
  for (const [month, text] of Object.entries(texts)) {
    if (text.trim() === "") totals[month] = null;
    else {
      const parsed = parseUsd(text);
      if (parsed.ok) totals[month] = parsed.cents;
      else problems[month] = parsed.message;
    }
  }
  return { totals, problems };
}
