// The one-choice shortcuts on the Payment and Refund forms (spec: Fields per
// form): when only one thing is owed or held, the form names it instead of
// asking. Plain TypeScript, free of React.
import type { Cents } from "../core";
import type { RefundSource } from "./refunds";

/** "Pays INV-0012" when exactly one Invoice or Deposit is owed; otherwise null, and the form lists them. */
export function paysLine(
  owed: readonly { kind: "invoice" | "deposit"; title: string }[],
): string | null {
  if (owed.length !== 1) return null;
  const only = owed[0]!;
  return only.kind === "deposit"
    ? `Pays the ${only.title}`
    : `Pays ${only.title}`;
}

const keyOf = (s: RefundSource) =>
  s.kind === "credit" ? "credit" : s.quotationId;

/**
 * Where a Refund starts: the Deposit of the Quotation it was opened from, or
 * the first held, with all of it as the Amount. `only` when nothing else is
 * held, so the form shows it chosen instead of asking.
 */
export function refundStart(
  sources: readonly RefundSource[],
  quotationId?: string,
): { from: string; amount: Cents; only: boolean } | null {
  const first =
    sources.find(
      (s) => s.kind === "deposit" && s.quotationId === quotationId,
    ) ?? sources[0];
  if (!first) return null;
  return { from: keyOf(first), amount: first.held, only: sources.length === 1 };
}
