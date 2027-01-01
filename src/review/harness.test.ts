import { describe, it } from "vitest";
import { coreEvents } from "../core/harness/events";
import { runSequences } from "../core/harness/harness";
import { RULES } from "../core/harness/rules";
import { correctionEvents } from "../corrections/harness";
import { invoiceFromLines } from "../documents/harness";
import {
  depositOnQuotation,
  paymentFromScreen,
  refundOnScreen,
} from "../payments/harness";
import { adjustmentEvents, adjustmentRules } from "./harness";

describe("random sequences with period-end adjustments", () => {
  it("keep the seven rules, and adjustments change no balance, money or sales shown and are always reversed", () => {
    runSequences({
      events: [
        ...coreEvents,
        invoiceFromLines,
        paymentFromScreen,
        depositOnQuotation,
        refundOnScreen,
        ...correctionEvents,
        ...adjustmentEvents,
        ...adjustmentEvents,
      ],
      rules: [...RULES, ...adjustmentRules],
      numRuns: 300,
      maxSteps: 40,
    });
  }, 120_000);
});
