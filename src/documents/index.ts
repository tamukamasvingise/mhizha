// Documents (spec section 6): Drafts and Issued Invoices, plain TypeScript
// over the records, free of React. Screens use `documents(useDb(), Date.now)`.
//
// A Draft has no number, is freely changed and may be deleted (a marker is
// left). Issuing gives it the next number, the real date and time, a frozen
// copy of the details it prints, and posts Customers owe / Sales, all in one
// save; after that the database refuses any change. Statuses are worked out.
//
// The module is built from its parts: drafts, issuing, quotations, print and
// list, over the shared record helpers in rows. Callers see one object.
import type { Db } from "../db";
import { rows } from "./rows";
import { drafts } from "./drafts";
import { issuing } from "./issuing";
import { list } from "./list";
import { quotations } from "./quotations";
import { print } from "./print";

export { openDraftAt } from "./openDraft";
export type {
  LineInput,
  Line,
  Draft,
  Issued,
  QuotationAnswer,
  Quotation,
  FromQuotation,
  ListFilter,
  ListItem,
} from "./types";

export function documents(db: Db, clock: () => number) {
  const k = rows(db, clock);
  const d = drafts(k);
  const i = issuing(k, d);
  const l = list(k);
  return { ...d, ...i, ...l, ...quotations(k, d, i, l), ...print(k, d, i) };
}

export type Documents = ReturnType<typeof documents>;
