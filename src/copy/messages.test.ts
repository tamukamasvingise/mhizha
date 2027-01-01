import { describe, expect, it } from "vitest";
import { bothChangedText } from "../backup/restore";
import { messages } from "../db/database";
import { largeTotalText } from "../documents/issuing";
import { countWords, LOSS_WARNING_LIMIT } from "./lines";

// Messages built in code, outside the leads and hints the words test reads,
// keep to DESIGN-SYSTEM.md ("Words") too.

const sentences = (t: string) =>
  t.split(/(?<=[.?!])\s+/).filter(Boolean).length;

describe("Messages built in code", () => {
  it("gives the problem screen one instruction of at most 12 words, promising nothing", () => {
    for (const m of Object.values(messages)) {
      expect(countWords(m), m).toBeLessThanOrEqual(12);
      expect(sentences(m), m).toBe(1);
      expect(m).not.toMatch(/Nothing was lost/);
    }
  });

  it("warns of changes on two phones in two sentences of at most 20 words, with Backup capitalised", () => {
    const t = bothChangedText({ since: "2026-12-01" });
    expect(t).toBe(
      "This Backup and this phone both changed since 1 December 2026. Restoring loses this phone's changes.",
    );
    expect(countWords(t)).toBeLessThanOrEqual(LOSS_WARNING_LIMIT);
  });

  it("says the large-total check in one line of at most 12 words", () => {
    expect(largeTotalText(5_000)).toBe(
      "This total is over ten times your largest Invoice, US$50.00.",
    );
  });
});
