// Hands the reminder plan to the phone. The phone side (expo-notifications in
// the app, a fake in tests) comes in as a Notifier.
import type { Db } from "../db";
import { reminderPlan, remindersSetFrom, type PlannedReminder } from ".";

export type Notifier = {
  /** The IDs of the reminders the phone is holding to show later. */
  scheduled(): Promise<string[]>;
  schedule(r: PlannedReminder): Promise<void>;
  cancel(id: string): Promise<void>;
};

/** Leaves the phone holding exactly the planned reminders; ones already held stay as they are. */
export async function setReminders(
  plan: readonly PlannedReminder[],
  phone: Notifier,
): Promise<void> {
  const held = new Set(await phone.scheduled());
  const wanted = new Set(plan.map((r) => r.id));
  for (const id of held) if (!wanted.has(id)) await phone.cancel(id);
  for (const r of plan) if (!held.has(r.id)) await phone.schedule(r);
}

/**
 * Keeps the phone's reminders in step with one set of records. `now` sets
 * them (once at start, and when a screen changes what they depend on);
 * `ifChanged` sets them only if the records or the last Backup changed since
 * they were last set, so switching apps on its own sets nothing.
 */
export function keepRemindersSet(
  db: Db,
  clock: () => number,
  phone: Notifier,
): { now(): Promise<void>; ifChanged(): Promise<void> } {
  let setFrom: string | null = null;
  const now = async () => {
    const from = remindersSetFrom(db);
    await setReminders(reminderPlan(db, clock), phone);
    setFrom = from;
  };
  return {
    now,
    ifChanged: () =>
      remindersSetFrom(db) === setFrom ? Promise.resolve() : now(),
  };
}
