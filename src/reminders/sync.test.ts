import { describe, expect, it } from "vitest";
import type { PlannedReminder } from ".";
import { recordBackupAnswer } from "../backup";
import { noAddress, people, untagged } from "../people";
import { freshDb } from "../testing";
import { keepRemindersSet, setReminders, type Notifier } from "./sync";

// Handing the plan to the phone: Android ends up holding exactly the planned
// reminders, and ones it already holds are left alone (so working the plan
// out again on every open never shows a reminder twice).

function fakePhone(held: string[] = []) {
  const ids = new Set(held);
  const calls: string[] = [];
  const phone: Notifier = {
    scheduled: async () => [...ids],
    schedule: async (r) => {
      calls.push(`schedule ${r.id}`);
      ids.add(r.id);
    },
    cancel: async (id) => {
      calls.push(`cancel ${id}`);
      ids.delete(id);
    },
  };
  return { phone, ids, calls };
}

const reminder = (id: string): PlannedReminder => ({
  id,
  kind: "backup",
  at: 1,
  title: "Time to make a Backup",
  body: "",
});

describe("setReminders", () => {
  it("sets every planned reminder on a phone holding none (as after a fresh install)", async () => {
    const { phone, ids } = fakePhone();
    await setReminders(
      [reminder("backup-2026-11-10"), reminder("backup-2026-11-17")],
      phone,
    );
    expect([...ids].sort()).toEqual(["backup-2026-11-10", "backup-2026-11-17"]);
  });

  it("cancels reminders no longer planned and keeps the ones still planned", async () => {
    const { phone, ids, calls } = fakePhone([
      "follow-up-a-2026-11-05",
      "backup-2026-11-10",
    ]);
    await setReminders(
      [reminder("backup-2026-11-10"), reminder("follow-up-a-2026-11-09")],
      phone,
    );
    expect([...ids].sort()).toEqual([
      "backup-2026-11-10",
      "follow-up-a-2026-11-09",
    ]);
    expect(calls).toEqual([
      "cancel follow-up-a-2026-11-05",
      "schedule follow-up-a-2026-11-09",
    ]);
  });

  it("cancels everything when nothing is planned", async () => {
    const { phone, ids } = fakePhone(["backup-2026-11-10"]);
    await setReminders([], phone);
    expect([...ids]).toEqual([]);
  });
});

describe("keepRemindersSet", () => {
  const harare = (date: string, time = "12:00") =>
    Date.parse(`${date}T${time}:00+02:00`);

  function setUp() {
    let now = harare("2026-11-02");
    const clock = () => now;
    const db = freshDb(clock);
    const p = people(db, () => "2026-11-02");
    const id = p.addCustomer({
      kind: "person",
      name: "Tendai Moyo",
      phones: [untagged("077 123 4567")],
      whatsapp: "",
      email: "",
      address: { ...noAddress, city: "Harare" },
      taxNumber: "",
      firstSiteName: "Home",
      note: "",
    });
    const fake = fakePhone();
    let reads = 0;
    const phone: Notifier = {
      ...fake.phone,
      scheduled: () => (reads++, fake.phone.scheduled()),
    };
    const keep = keepRemindersSet(db, clock, phone);
    return {
      db,
      p,
      id,
      fake,
      keep,
      setsDone: () => reads,
      later: (t: number) => (now = t),
    };
  }

  it("sets them once at start, and switching apps after that sets nothing", async () => {
    const s = setUp();
    s.p.setFollowUp(s.id, "2026-11-05");
    await s.keep.now();
    expect(s.setsDone()).toBe(1);
    expect([...s.fake.ids]).toEqual([`follow-up-${s.id}-2026-11-05`]);
    await s.keep.ifChanged();
    await s.keep.ifChanged();
    expect(s.setsDone()).toBe(1);
  });

  it("sets them again after a change to the records", async () => {
    const s = setUp();
    await s.keep.now();
    s.later(harare("2026-11-03"));
    s.p.setFollowUp(s.id, "2026-11-09");
    await s.keep.ifChanged();
    expect(s.setsDone()).toBe(2);
    expect([...s.fake.ids]).toContain(`follow-up-${s.id}-2026-11-09`);
  });

  it("sets them again after a Backup is saved", async () => {
    const s = setUp();
    s.later(harare("2026-11-03"));
    s.p.setFollowUp(s.id, "2026-11-20");
    await s.keep.now();
    expect([...s.fake.ids]).toContain("backup-2026-11-10");
    s.later(harare("2026-11-04"));
    recordBackupAnswer(s.db, true, harare("2026-11-04"));
    await s.keep.ifChanged();
    expect(s.setsDone()).toBe(2);
    expect([...s.fake.ids]).not.toContain("backup-2026-11-10");
  });
});
