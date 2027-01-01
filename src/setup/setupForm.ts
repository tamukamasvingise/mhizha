// The setup forms' rules for what the User types: each reader takes the typed
// text and returns the values to save or the problems to show. Plain
// TypeScript, free of React.
import {
  done,
  refusal,
  refused,
  wholeNumber,
  type Problems,
  type Read,
} from "../core";
import type { Db } from "../db";
import { dateFromParts, type PlainDate } from "../dates";
import { numbers, type DocumentType } from "../numbers";
import type { BusinessDetails } from "./store";
import { stepProblems } from "./wizard";

/** A number typed in whole digits; NaN for anything else, for the save to refuse. */
const whole = (text: string): number => wholeNumber(text) ?? NaN;

/** The Business details with how many days a new Quotation is valid for, and how many days after issue a new Invoice is due. */
export function validityFrom(
  texts: { validDays: string; dueDays: string },
  business: BusinessDetails,
): Read<BusinessDetails> {
  const next = {
    ...business,
    quotationValidDays: whole(texts.validDays),
    paymentDueDays: whole(texts.dueDays),
  };
  const problems = stepProblems("validity", next);
  return Object.keys(problems).length ? refused(problems) : done(next);
}

/** The Start date as typed: day, month and year. */
export type StartTexts = { day: string; month: string; year: string };

/** A date as its three fields, as the Start date form opens. */
export function startTexts(date: PlainDate): StartTexts {
  const [y, m, d] = date.split("-");
  return { day: String(Number(d)), month: String(Number(m)), year: y! };
}

/** The Start date typed, if it is a real day. */
export function startFrom(texts: StartTexts): Read<PlainDate> {
  const date = dateFromParts(texts.day, texts.month, texts.year);
  return date
    ? done(date)
    : refused({
        start: "Enter a real day, such as 1 11 2026 for 1 November 2026.",
      });
}

/** The first number of each Document type, as the form opens. */
export function numberTexts(db: Db): Record<DocumentType, string> {
  const out = {} as Record<DocumentType, string>;
  for (const c of numbers(db).counters())
    out[c.type] = String(c.startingNumber);
  return out;
}

/** Saves each first number typed that changed; a locked one is left alone. Returns the problems by Document type; empty when all saved. */
export function saveStartingNumbers(
  db: Db,
  texts: Readonly<Record<DocumentType, string>>,
): Problems {
  const found: Problems = {};
  for (const c of numbers(db).counters()) {
    if (c.locked) continue;
    const n = whole(texts[c.type]);
    const problem =
      n === c.startingNumber
        ? null
        : (refusal(() => numbers(db).setStart(c.type, n))?.message ?? null);
    if (problem) found[c.type] = problem;
  }
  return found;
}
