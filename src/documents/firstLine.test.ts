import { describe, expect, it } from "vitest";
import { newLineStart } from "./firstLine";

// A new line on a Draft (owner, 2026-12-10): on an Invoice for a Job, the
// first line's Description starts as the Job's "What is the work?" text, so a
// first Invoice needs only its price typed. Every other new line starts empty.

const invoice = {
  type: "INV" as const,
  quotationId: null,
  reentry: null,
  lineCount: 0,
};

describe("A new line's start", () => {
  it("starts the first line of an Invoice for a Job with the Job's work", () => {
    expect(newLineStart(invoice, "Kitchen rewiring")).toEqual({
      priceListItemId: null,
      description: "Kitchen rewiring",
      unit: "",
      quantity: 1000,
      unitPrice: 0,
    });
  });

  it("starts empty once the Invoice has a line", () => {
    expect(
      newLineStart({ ...invoice, lineCount: 1 }, "Kitchen rewiring")
        .description,
    ).toBe("");
  });

  it("starts empty with no Job, on a Quotation, on an Invoice from a Quotation, and when entering a Document again", () => {
    expect(newLineStart(invoice, null).description).toBe("");
    expect(
      newLineStart({ ...invoice, type: "QUO" }, "Kitchen rewiring").description,
    ).toBe("");
    expect(
      newLineStart({ ...invoice, quotationId: "q1" }, "Kitchen rewiring")
        .description,
    ).toBe("");
    expect(
      newLineStart({ ...invoice, reentry: { number: 45 } }, "Kitchen rewiring")
        .description,
    ).toBe("");
  });

  it("starts with a quantity of 1 and no price", () => {
    const l = newLineStart(invoice, null);
    expect(l.quantity).toBe(1000);
    expect(l.unitPrice).toBe(0);
  });
});
