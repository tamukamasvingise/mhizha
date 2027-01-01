// Ticket 08: the indexes the busy screens need, and the timings CI prints.
import { describe, expect, it } from "vitest";
import { openDatabase, steps, type Db } from "../db";
import { nodePlatform } from "../db/node";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { countingBytes, freshDb } from "../testing";
import { fillLarge } from "./largeRecords";
import {
  describeTimings,
  LIMITS_MS,
  runSpeedCheck,
  timeBusyScreens,
} from "./timings";

const INDEXES = [
  "document_line_position",
  "follow_up_due",
  "journal_line_account",
  "payment_date",
  "document_issue_date",
  "document_line_price_item",
];

const indexes = (db: Db) =>
  db
    .all("SELECT name FROM sqlite_master WHERE type = 'index'")
    .map((r) => String(r.name));

describe("the indexes for the busy screens", () => {
  it("come in their own upgrade step, 22", () => {
    const step = steps.find((s) => s.to === 22)!;
    expect(step).toMatchObject({
      to: 22,
      name: "Indexes for Home, the Documents list and the money figures",
    });
    const before = openDatabase({
      platform: nodePlatform(),
      appVersion: "1.0.0",
      random: countingBytes,
      steps: steps.slice(0, 21),
    });
    if (!before.ok) throw new Error(before.problem);
    expect(indexes(before.db)).not.toContain("follow_up_due");
    expect(INDEXES.every((x) => indexes(freshDb()).includes(x))).toBe(true);
  });

  it("let Home’s follow-ups and a Draft’s lines be read without scanning or sorting", () => {
    const db = freshDb();
    const plan = (sql: string, params: string[]) =>
      db
        .all(`EXPLAIN QUERY PLAN ${sql}`, params)
        .map((r) => String(r.detail))
        .join("; ");
    expect(
      plan(
        "SELECT * FROM follow_up WHERE done_at IS NULL AND due_date <= ? ORDER BY due_date",
        ["2026-12-01"],
      ),
    ).toContain("follow_up_due");
    const lines = plan(
      "SELECT * FROM document_line WHERE document_id = ? AND deleted_at IS NULL ORDER BY position",
      ["x"],
    );
    expect(lines).toContain("document_line_position");
    expect(lines).not.toContain("TEMP B-TREE");
  });
});

describe("timing the busy screens", () => {
  const time = { now: 0 };
  const db = freshDb(() => time.now);
  fillLarge(db, time, { customers: 6 });

  it("times opening Home, opening Documents and recording a Payment, each against its limit", () => {
    let ms = 0;
    const timings = timeBusyScreens(
      db,
      () => time.now,
      () => (ms += 10),
    );
    expect(timings).toEqual([
      { name: "home", ms: 10, limitMs: LIMITS_MS.home, ok: true },
      { name: "documents", ms: 10, limitMs: LIMITS_MS.documents, ok: true },
      { name: "payment", ms: 10, limitMs: LIMITS_MS.payment, ok: true },
    ]);
    expect(describeTimings(timings)).toEqual([
      `✓ Opening Home: 10 ms (limit ${LIMITS_MS.home} ms)`,
      `✓ Opening Documents: 10 ms (limit ${LIMITS_MS.documents} ms)`,
      `✓ Recording a Payment: 10 ms (limit ${LIMITS_MS.payment} ms)`,
    ]);
  });

  it("fails a time over its limit", () => {
    let ms = 0;
    const timings = timeBusyScreens(
      db,
      () => time.now,
      () => (ms += 10),
      { home: 5, documents: 10, payment: 10 },
    );
    expect(timings.map((x) => x.ok)).toEqual([false, true, true]);
    expect(describeTimings(timings)[0]).toBe(
      "! Opening Home: 10 ms (limit 5 ms)",
    );
  });

  it("makes the sample in its own file and deletes it afterwards", () => {
    const dir = mkdtempSync(join(tmpdir(), "mhizha-speed-"));
    const timings = runSpeedCheck({
      platform: nodePlatform(dir),
      random: countingBytes,
      now: () => performance.now(),
      size: { customers: 2 },
    });
    expect(timings.map((x) => x.name)).toEqual([
      "home",
      "documents",
      "payment",
    ]);
    expect(readdirSync(dir)).toEqual([]);
  });

  it("are checked by the emulator job, which prints them and fails over a limit", () => {
    const script = readFileSync("scripts/ci/launch-check.sh", "utf8");
    expect(script).toContain("mhizha-test://self-test/speed");
    expect(script).toContain("MHIZHA_SPEED");
  });
});
