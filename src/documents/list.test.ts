// Ticket 08: the Documents list works out every status in a fixed number of
// queries, however many Documents there are, and gives what the per-row
// reading gives.
import { describe, expect, it } from "vitest";
import { invoiceStatus } from "../core";
import type { Db } from "../db";
import { todayAt } from "../dates";
import { appliedTo } from "../ledger/allocations";
import { writtenOff } from "../ledger/corrections";
import { fillLarge } from "../speed/largeRecords";
import { freshDb } from "../testing";
import { documents, type ListFilter } from ".";
import { filterItems } from "./list";
import { rows } from "./rows";

function sample(customers: number) {
  const time = { now: 0 };
  const db = freshDb(() => time.now);
  fillLarge(db, time, { customers });
  return { db, clock: () => time.now };
}

/** Counts the reads `fn` makes. */
function reads(db: Db, fn: (db: Db) => unknown): number {
  let n = 0;
  const counted = new Proxy(db, {
    get(target, key) {
      const v = Reflect.get(target, key) as unknown;
      if (key === "get" || key === "all")
        return (...a: unknown[]) => (
          n++,
          (v as (...x: unknown[]) => unknown).apply(target, a)
        );
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
  fn(counted);
  return n;
}

/** Each Document's status read one by one, as the list did before ticket 08. */
function statusOneByOne(db: Db, clock: () => number, id: string): string {
  const k = rows(db, clock);
  const r = db.get("SELECT * FROM document WHERE id = ?", [id])!;
  if (r.number == null) return "draft";
  if (
    r.type !== "QUO" &&
    db.get("SELECT 1 AS x FROM cancellation WHERE document_id = ?", [id])
  )
    return "cancelled";
  const today = todayAt(clock());
  if (r.type === "QUO") return k.statusOf(r, today);
  if (r.type === "REF") return "refunded";
  if (r.type === "REC")
    return db.get("SELECT 1 AS x FROM payment WHERE receipt_id = ?", [id])
      ? "received"
      : "applied";
  return invoiceStatus(
    {
      total: Number(r.total),
      applied: appliedTo(db, id),
      writtenOff: writtenOff(db, id),
      dueDate: String(r.due_date),
    },
    today,
  );
}

describe("the Documents list over many Documents", () => {
  const { db, clock } = sample(24);
  const d = documents(db, clock);
  const all = d.list({ withLost: true });

  it("gives each Document the status read one by one, with every status present", () => {
    expect(all.length).toBeGreaterThan(200);
    for (const x of all)
      expect([x.title, x.status]).toEqual([
        x.title,
        statusOneByOne(db, clock, x.id),
      ]);
    expect(new Set(all.map((x) => x.status))).toEqual(
      new Set([
        "draft",
        "paid",
        "part-paid",
        "overdue",
        "unpaid",
        "closed",
        "cancelled",
        "accepted",
        "declined",
        "superseded",
        "expired",
        "issued",
        "received",
        "applied",
        "refunded",
      ]),
    );
  });

  it("works out a Draft’s Total from its lines", () => {
    for (const x of all.filter((y) => y.draft))
      expect(x.total).toBe(d.draft(x.id).totals.total);
  });

  it("makes the same number of reads for 3 Customers as for 12", () => {
    const small = sample(3);
    const large = sample(12);
    const count = (s: typeof small) =>
      reads(s.db, (db) => documents(db, s.clock).list({ withLost: true }));
    expect(count(small)).toBe(count(large));
    expect(count(large)).toBeLessThanOrEqual(3);
  });

  it("filters the full list as a filtered list gives", () => {
    for (const filter of [
      "drafts",
      "quotations",
      "invoices",
      "receipts",
    ] as ListFilter[]) {
      expect(filterItems(all, filter)).toEqual(
        d.list({ filter, withLost: true }),
      );
    }
    expect(filterItems(all, "all")).toBe(all);
  });
});
