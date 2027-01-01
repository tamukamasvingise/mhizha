import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db";
import { noAddress, people, untagged, type People } from "../people";
import { recordBackupAnswer } from "../backup";
import { freshDb, countingBytes } from "../testing";
import { openDatabase, steps } from "../db";
import { nodePlatform } from "../db/node";
import {
  backupReminder,
  lastRecordChange,
  NOT_RECORDS,
  placeForReminder,
  reminderPlan,
} from ".";

// Reminders (spec sections 5 and 11): the notifications the phone is told to
// show, worked out from the records each time.

/** Milliseconds at a time of day in Harare (two hours ahead of UTC). */
const harare = (date: string, time = "12:00") =>
  Date.parse(`${date}T${time}:00+02:00`);

let now = harare("2026-11-02");
let db: Db;
let p: People;
let tendai: string;

const plan = () => reminderPlan(db, () => now);
const todayText = () =>
  new Date(now + 2 * 3_600_000).toISOString().slice(0, 10);

function customer(name: string): string {
  return p.addCustomer({
    kind: "person",
    name,
    phones: [untagged("077 123 4567")],
    whatsapp: "",
    email: "",
    address: { ...noAddress, city: "Harare" },
    taxNumber: "",
    firstSiteName: "Home",
    note: "",
  });
}

beforeEach(() => {
  now = harare("2026-11-02");
  db = freshDb(() => now);
  p = people(db, () => todayText());
  tendai = customer("Tendai Moyo");
});

describe("Follow-up reminders", () => {
  it("none when no follow-up is set", () => {
    expect(plan().filter((r) => r.kind === "follow-up")).toEqual([]);
  });

  it("shows on the follow-up date at 08:00 in Harare, carrying the Customer it is about", () => {
    p.setFollowUp(tendai, "2026-11-05");
    expect(plan()).toEqual([
      {
        id: `follow-up-${tendai}-2026-11-05`,
        kind: "follow-up",
        at: harare("2026-11-05", "08:00"),
        title: "Follow-up today",
        body: "You set today to follow up a Customer. Tap to see who, then call or message them.",
        customerId: tendai,
      },
    ]);
  });

  it("names no Customer in the text the lock screen shows", () => {
    p.setFollowUp(tendai, "2026-11-05");
    const [r] = plan();
    expect(`${r!.title} ${r!.body}`).not.toMatch(/Tendai|Moyo/);
  });

  it("moves when the date changes and goes when the follow-up is done", () => {
    p.setFollowUp(tendai, "2026-11-05");
    p.setFollowUp(tendai, "2026-11-09");
    expect(plan().map((r) => r.at)).toEqual([harare("2026-11-09", "08:00")]);
    p.followUpDone(tendai);
    expect(plan()).toEqual([]);
  });

  it("none once 08:00 on the day has passed: Needs you lists it instead", () => {
    p.setFollowUp(tendai, "2026-11-02");
    expect(plan()).toEqual([]);
    now = harare("2026-11-02", "07:30");
    expect(plan().map((r) => r.at)).toEqual([harare("2026-11-02", "08:00")]);
  });

  it("none for an archived Customer", () => {
    p.setFollowUp(tendai, "2026-11-05");
    p.archiveCustomer(tendai);
    expect(plan()).toEqual([]);
  });

  it("several Customers, soonest first", () => {
    const chipo = customer("Chipo Ndlovu");
    p.setFollowUp(tendai, "2026-11-20");
    p.setFollowUp(chipo, "2026-11-04");
    expect(plan().map((r) => r.customerId)).toEqual([chipo, tendai]);
  });
});

describe("Tapping a reminder", () => {
  // What the phone hands back when a reminder is tapped: the data it was set with.
  const tapped = (r: { kind: string; customerId?: string }) =>
    placeForReminder(db, { kind: r.kind, customerId: r.customerId });

  it("opens the Customer a follow-up is about", () => {
    p.setFollowUp(tendai, "2026-11-05");
    expect(tapped(plan()[0]!)).toEqual({
      tab: "customers",
      screen: "tab",
      subs: [{ screen: "customer", id: tendai }],
    });
  });

  it("opens Home for a Customer no longer in the records (after a Restore) or for anything else", () => {
    expect(
      tapped({
        kind: "follow-up",
        customerId: "00000000-0000-7000-8000-000000000000",
      }),
    ).toBeNull();
    expect(tapped({ kind: "backup" })).toBeNull();
    expect(placeForReminder(db, undefined)).toBeNull();
    expect(
      placeForReminder(db, { kind: "follow-up", customerId: 7 }),
    ).toBeNull();
  });
});

describe("The weekly Backup reminder", () => {
  const backups = () => plan().filter((r) => r.kind === "backup");
  const change = () =>
    p.updateCustomer(tendai, { ...p.customer(tendai), taxNumber: String(now) });

  it("none while nothing has changed since Mhizha was first opened", () => {
    now = harare("2026-12-30");
    expect(backups()).toEqual([]);
    expect(backupReminder(db, () => now).due).toBe(false);
  });

  it("after a change with no Backup yet: once a week at 09:00, the first 09:00 more than 7 days after Mhizha was first opened", () => {
    now = harare("2026-11-03");
    change();
    expect(backups()).toEqual([
      {
        id: "backup-2026-11-10",
        kind: "backup",
        at: harare("2026-11-10", "09:00"),
        title: "Time to make a Backup",
        body: "Your records have changed and you have not made a Backup yet. Open Mhizha to make one.",
      },
      expect.objectContaining({
        id: "backup-2026-11-17",
        at: harare("2026-11-17", "09:00"),
      }),
      expect.objectContaining({
        id: "backup-2026-11-24",
        at: harare("2026-11-24", "09:00"),
      }),
      expect.objectContaining({
        id: "backup-2026-12-01",
        at: harare("2026-12-01", "09:00"),
      }),
    ]);
    expect(backupReminder(db, () => now)).toEqual({
      due: false,
      lastBackup: null,
    });
  });

  it("is due (Needs you) once the change is in and the last Backup is more than 7 days old", () => {
    now = harare("2026-11-03");
    change();
    now = harare("2026-11-09", "11:59");
    expect(backupReminder(db, () => now).due).toBe(false);
    now = harare("2026-11-09", "12:01");
    expect(backupReminder(db, () => now)).toEqual({
      due: true,
      lastBackup: null,
    });
    expect(backups()[0]!.id).toBe("backup-2026-11-10");
    // Once the 09:00 one has gone by, the next is a week later, not tomorrow.
    now = harare("2026-11-10", "10:00");
    expect(backups()[0]!.id).toBe("backup-2026-11-17");
  });

  it("counts from the last Backup the User said was saved", () => {
    now = harare("2026-11-03");
    change();
    now = harare("2026-11-10", "15:00");
    recordBackupAnswer(db, true, now);
    expect(backups()).toEqual([]);
    expect(backupReminder(db, () => now).due).toBe(false);
    now = harare("2026-11-11");
    change();
    expect(backups()[0]).toEqual({
      id: "backup-2026-11-18",
      kind: "backup",
      at: harare("2026-11-18", "09:00"),
      title: "Time to make a Backup",
      body: "Your records have changed since your last Backup on 10 November 2026. Open Mhizha to make a new one.",
    });
    now = harare("2026-11-17", "15:01");
    expect(backupReminder(db, () => now)).toEqual({
      due: true,
      lastBackup: "2026-11-10",
    });
  });

  it("a Backup the User did not save does not count", () => {
    now = harare("2026-11-03");
    change();
    now = harare("2026-11-10");
    recordBackupAnswer(db, false, now);
    expect(backupReminder(db, () => now)).toEqual({
      due: true,
      lastBackup: null,
    });
  });

  it("keeps the same weekly times however often it is worked out", () => {
    now = harare("2026-11-03");
    change();
    const first = backups().map((r) => r.id);
    now = harare("2026-11-04", "18:00");
    expect(backups().map((r) => r.id)).toEqual(first);
  });

  it("the update check and the logs are not changes to back up", () => {
    now = harare("2026-11-20");
    db.logError("test", "a problem");
    db.insert("update_check", {});
    expect(backups()).toEqual([]);
  });

  it("the Review's own bookkeeping, written when Mhizha opens after a period ends, is not a change to back up", () => {
    now = harare("2026-12-02");
    db.insert("review_period", {
      period_start: "2026-11-01",
      period_end: "2026-11-30",
    });
    expect(backups()).toEqual([]);
  });

  it("comes after follow-ups due sooner", () => {
    now = harare("2026-11-03");
    change();
    p.setFollowUp(tendai, "2026-11-12");
    expect(
      plan()
        .map((r) => r.id)
        .slice(0, 3),
    ).toEqual([
      "backup-2026-11-10",
      `follow-up-${tendai}-2026-11-12`,
      "backup-2026-11-17",
    ]);
  });
});

describe("The time of the last change to the records", () => {
  const iso = (ms: number) => new Date(ms).toISOString();

  it("is the time of the latest change, and a Backup does not move it", () => {
    const start = lastRecordChange(db);
    expect(start).toBe(iso(harare("2026-11-02")));
    now = harare("2026-11-03", "10:00");
    p.setFollowUp(tendai, "2026-11-20");
    expect(lastRecordChange(db)).toBe(iso(now));
    now = harare("2026-11-04", "09:00");
    p.updateCustomer(tendai, {
      ...p.customer(tendai),
      whatsapp: "077 765 4321",
    });
    expect(lastRecordChange(db)).toBe(iso(now));
    now = harare("2026-11-12");
    recordBackupAnswer(db, true, now);
    expect(lastRecordChange(db)).toBe(iso(harare("2026-11-04", "09:00")));
    expect(backupReminder(db, () => now).due).toBe(false);
    now = harare("2026-11-13");
    p.setFollowUp(tendai, "2026-11-25");
    expect(lastRecordChange(db)).toBe(iso(now));
    now = harare("2026-11-20", "12:01");
    expect(backupReminder(db, () => now)).toEqual({
      due: true,
      lastBackup: "2026-11-12",
    });
  });

  it("logs, the update check and other bookkeeping do not move it", () => {
    const before = lastRecordChange(db);
    now = harare("2026-11-20");
    db.logError("test", "a problem");
    db.insert("update_check", {});
    db.insert("review_period", {
      period_start: "2026-11-01",
      period_end: "2026-11-30",
    });
    expect(lastRecordChange(db)).toBe(before);
  });

  it("is kept for every table of records, including ones added later", () => {
    const tracked = db
      .all(
        "SELECT DISTINCT tbl_name FROM sqlite_master WHERE type = 'trigger' AND name GLOB '*_moves_last_change_*'",
      )
      .map((r) => String(r.tbl_name));
    const records = db
      .all(
        `SELECT m.name FROM sqlite_master m WHERE m.type = 'table'
         AND EXISTS (SELECT 1 FROM pragma_table_info(m.name) c WHERE c.name = 'changed_at')`,
      )
      .map((r) => String(r.name))
      .filter((t) => !NOT_RECORDS.has(t));
    expect(tracked.sort()).toEqual(records.sort());
  });

  it("records upgraded from before it was kept start from their latest change", () => {
    const platform = nodePlatform();
    const open = (upTo: number, clock: number) => {
      const o = openDatabase({
        platform,
        appVersion: "1.0.0",
        random: countingBytes,
        clock: () => clock,
        steps: steps.slice(0, upTo),
      });
      if (!o.ok) throw new Error(o.problem);
      return o.db;
    };
    // A database from before step 19, upgraded through every step after it.
    const old = open(
      steps.findIndex((s) => s.to === 19),
      harare("2026-11-02"),
    );
    people(old, () => "2026-11-02").addCustomer({
      kind: "person",
      name: "Chipo Ndlovu",
      phones: [untagged("077 123 4567")],
      whatsapp: "",
      email: "",
      address: { ...noAddress, city: "Harare" },
      taxNumber: "",
      firstSiteName: "Home",
      note: "",
    });
    old.close();
    const upgraded = open(steps.length, harare("2026-11-09"));
    expect(lastRecordChange(upgraded)).toBe(iso(harare("2026-11-02")));
    upgraded.close();
  });
});
