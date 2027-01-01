// How a new line on a Draft starts (owner, 2026-12-10): on an Invoice for a
// Job, the first line's Description starts as the Job's "What is the work?"
// text, kept or typed over. Plain TypeScript, free of React.
import type { LineInput } from "./index";

/** A quantity of 1: quantities are kept in thousandths. */
const ONE = 1000;

/** What a new line starts with on a Draft, given its Job's work (null when it has no Job). */
export function newLineStart(
  draft: {
    type: string;
    quotationId: string | null;
    reentry: object | null;
    lineCount: number;
  },
  jobWork: string | null,
): LineInput {
  const first =
    draft.type === "INV" &&
    draft.quotationId === null &&
    draft.reentry === null &&
    draft.lineCount === 0;
  return {
    priceListItemId: null,
    description: first && jobWork ? jobWork : "",
    unit: "",
    quantity: ONE,
    unitPrice: 0,
  };
}
