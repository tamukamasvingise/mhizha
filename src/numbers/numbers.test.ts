import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db";
import { freshDb } from "../testing";
import { numbers, type Numbers } from ".";

let db: Db;
let n: Numbers;
beforeEach(() => {
  db = freshDb();
  n = numbers(db);
});

describe("Document numbers", () => {
  it("start at 1 for each type, printed with at least four digits", () => {
    expect(
      n
        .counters()
        .map((c) => [c.type, n.printed(c.type, n.next(c.type)), c.locked]),
    ).toEqual([
      ["QUO", "QUO-0001", false],
      ["INV", "INV-0001", false],
      ["REC", "REC-0001", false],
      ["REF", "REF-0001", false],
    ]);
    expect(n.printed("INV", 1234567)).toBe("INV-1234567");
  });
});

describe("Starting number", () => {
  it("can be any whole number from 1 to 999999", () => {
    n.setStart("INV", 46);
    expect(n.firstIssued("INV")).toBe("INV-0046");
    expect(n.next("INV")).toBe(46);
    for (const bad of [0, 1.5, 1_000_000])
      expect(() => n.setStart("INV", bad)).toThrow(
        "Enter a whole number from 1 to 999999.",
      );
  });

  it("is fixed once the first Document of that type is Issued", () => {
    expect(n.take("QUO")).toBe(1);
    expect(n.counters()[0]).toMatchObject({
      type: "QUO",
      locked: true,
      lastNumber: 1,
    });
    expect(n.firstIssued("QUO")).toBeNull();
    expect(n.anyIssued()).toBe(true);
    expect(() => n.setStart("QUO", 10)).toThrow(
      "Quotations have been issued, so their numbers can no longer change.",
    );
    // The database itself refuses it too.
    expect(() =>
      db.run(
        "UPDATE document_counter SET starting_number = 10 WHERE type = 'QUO'",
      ),
    ).toThrow();
    n.setStart("INV", 10);
    expect(n.firstIssued("INV")).toBe("INV-0010");
  });
});

describe("Next number", () => {
  it("is the starting number, then the one after the last Issued", () => {
    expect(n.anyIssued()).toBe(false);
    n.setStart("INV", 46);
    expect([n.take("INV"), n.take("INV"), n.next("INV")]).toEqual([46, 47, 48]);
    expect(n.next("QUO")).toBe(1);
  });

  it("moves past the numbers issued after the Backup when a Restore says so", () => {
    n.take("REC");
    n.skipTo("REC", 9, "2026-11-27T12:00:00.000Z");
    expect(n.printed("REC", n.next("REC"))).toBe("REC-0010");
    expect(n.counters().find((c) => c.type === "REC")!.lastNumber).toBe(9);
  });
});
