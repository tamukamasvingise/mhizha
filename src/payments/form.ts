// The Payment, Credit and Refund forms' rules for what the User types. Each
// reader takes the typed text and returns the values to save or the problems to
// show; the screens keep only their state and layout. Plain TypeScript, free of
// React.
import {
  amountText,
  done,
  fillOldestFirst,
  formatUsd,
  parseUsd,
  refused,
  typedAmount,
  type Cents,
  type Problems,
  type Read,
} from "../core";
import type { PaymentInput } from "./index";

/** One thing a Payment can pay: an open Invoice, or a Deposit on an accepted Quotation. */
export type Payable = {
  id: string;
  kind: "invoice" | "deposit";
  /** "INV-0001", or "Deposit on QUO-0001". */
  title: string;
  /** The most this Payment can put on it. */
  owed: Cents;
  /** What is filled in unless the User changes it. */
  suggested: Cents;
};

/** What a Payment's typed amount pays, as the form shows it and Check Payment confirms it. */
export type Paying = {
  /** The amount received; 0 while blank or unreadable. */
  amount: Cents;
  parts: PaymentInput["parts"];
  /** What is more than the ticked items take, kept as the Customer's Credit. */
  toCredit: Cents;
  /** What this Payment puts on each ticked item, by id. */
  on: Readonly<Record<string, Cents>>;
  /** The amount's problem, if it can't be read. Blank is left for the save to ask. */
  problems: Problems;
};

/** The amount received, spread oldest first over what is ticked: each Deposit takes its suggested amount and each changed amount is kept. */
export function paymentFrom(
  text: string,
  payables: readonly Payable[],
  ticked: ReadonlySet<string>,
  changed: Readonly<Record<string, Cents>>,
): Paying {
  const typed = amountTyped(text);
  const suggested = Object.fromEntries(
    payables
      .filter((x) => x.kind === "deposit")
      .map((x) => [x.id, x.suggested]),
  );
  const split = fillOldestFirst(
    typed.cents,
    payables.filter((x) => ticked.has(x.id)),
    { ...suggested, ...changed },
  );
  const kindOf = new Map(payables.map((x) => [x.id, x.kind]));
  return {
    amount: typed.cents,
    parts: split.parts.map((x) =>
      kindOf.get(x.id) === "deposit"
        ? { quotationId: x.id, amount: x.amount }
        : { invoiceId: x.id, amount: x.amount },
    ),
    toCredit: split.left,
    on: Object.fromEntries(split.parts.map((x) => [x.id, x.amount])),
    problems: typed.problems,
  };
}

/** The amount filled in for the User: what the ticked items take, each changed amount kept; blank when that is nothing. */
export function amountToFill(
  payables: readonly Payable[],
  ticked: ReadonlySet<string>,
  changed: Readonly<Record<string, Cents>>,
): string {
  const cents = payables
    .filter((x) => ticked.has(x.id))
    .reduce((sum, x) => sum + (changed[x.id] ?? x.suggested), 0);
  return cents > 0 ? amountText(cents) : "";
}

/** The amount the User puts on one Invoice or Deposit: no more than it takes. */
export function partAmountFrom(text: string, item: Payable): Read<Cents> {
  const a = parseUsd(text);
  if (!a.ok) return refused({ amount: a.message });
  if (a.cents > item.owed) return refused({ amount: limitText(item) });
  return done(a.cents);
}

/** "INV-0001 owes US$100.00. Put no more on it." or the most a Deposit can be. */
export function limitText(item: Payable): string {
  return item.kind === "deposit"
    ? `${item.title} can be at most ${formatUsd(item.owed)}.`
    : `${item.title} owes ${formatUsd(item.owed)}. Put no more on it.`;
}

/** The Credit to apply, on an Invoice or entering a "Credit applied" Receipt again. Applying it checks what is held. */
export function creditFrom(text: string): Read<Cents> {
  const a = parseUsd(text);
  return a.ok ? done(a.cents) : refused({ amount: a.message });
}

/** The amount paid back on a Refund; 0 while blank or unreadable. Issuing it checks what is held. */
export function refundAmountFrom(text: string): {
  amount: Cents;
  problems: Problems;
} {
  const typed = amountTyped(text);
  return { amount: typed.cents, problems: typed.problems };
}

/** An amount typed in US$: blank is nothing (the save asks for it); unreadable is nothing, with its problem. */
function amountTyped(text: string): { cents: Cents; problems: Problems } {
  const a = typedAmount(text);
  return a.ok
    ? { cents: a.cents, problems: {} }
    : { cents: 0, problems: { amount: a.message } };
}
