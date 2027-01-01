import { describe, it } from "vitest";
import { coreEvents } from "../core/harness/events";
import { runSequences } from "../core/harness/harness";
import { invoiceFromLines } from "../documents/harness";
import {
  creditAppliedWhenAgreed,
  depositOnQuotation,
  paymentFromScreen,
  refundOnScreen,
} from "../payments/harness";
import { correctionEvents } from "./harness";

describe("random sequences with Cancels and Write-offs", () => {
  it("keep the seven rules and a balanced ledger after every step", () => {
    runSequences({
      events: [
        ...coreEvents,
        invoiceFromLines,
        paymentFromScreen,
        paymentFromScreen,
        depositOnQuotation,
        creditAppliedWhenAgreed,
        refundOnScreen,
        ...correctionEvents,
        ...correctionEvents,
      ],
      numRuns: 300,
      maxSteps: 40,
    });
  }, 120_000);
});
