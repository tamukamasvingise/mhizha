// Reminders (spec sections 5 and 11): the notifications the phone is told to
// show. Plain TypeScript over `Db`, worked out from the records every time;
// nothing is stored. expo.ts hands the plan to Android.
import type { Db } from "../db";
import { addDays, longDate, todayAt, type PlainDate } from "../dates";
import { open, selectTab, start, type Place } from "../navigation";

export type ReminderKind = "follow-up" | "backup";

/**
 * One notification for Android to show at `at` (milliseconds, UTC). `title`
 * and `body` show on the lock screen, so they never name a Customer; a
 * follow-up carries its Customer in `customerId`, and tapping it opens them.
 */
export type PlannedReminder = {
  id: string;
  kind: ReminderKind;
  at: number;
  title: string;
  body: string;
  customerId?: string;
};

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Milliseconds at `hour`:00 in Harare (two hours ahead of UTC all year) on a plain date. */
function harareTime(date: string, hour: number): number {
  return Date.parse(`${date}T00:00:00Z`) + (hour - 2) * HOUR;
}

/** Follow-ups show at 08:00 on their day. */
export const FOLLOW_UP_HOUR = 8;
/** Android keeps at most 500 alarms per app; Mhizha sets far fewer. */
const MOST_FOLLOW_UPS = 50;

function followUps(db: Db, now: number): PlannedReminder[] {
  return db
    .all(
      `SELECT c.id, f.due_date FROM follow_up f JOIN customer c ON c.id = f.customer_id
       WHERE f.done_at IS NULL AND f.due_date >= ? AND c.archived_at IS NULL ORDER BY f.due_date, c.name`,
      [todayAt(now)],
    )
    .map((r): PlannedReminder => ({
      id: `follow-up-${String(r.id)}-${String(r.due_date)}`,
      kind: "follow-up",
      at: harareTime(String(r.due_date), FOLLOW_UP_HOUR),
      title: "Follow-up today",
      body: "You set today to follow up a Customer. Tap to see who, then call or message them.",
      customerId: String(r.id),
    }))
    .filter((r) => r.at > now)
    .slice(0, MOST_FOLLOW_UPS);
}

/**
 * Where a tapped reminder opens, from the data it was set with: a follow-up
 * opens its Customer. Null (Mhizha opens as usual, on Home) for anything else,
 * or for a Customer no longer in the records.
 */
export function placeForReminder(db: Db, data: unknown): Place | null {
  const d = (data ?? {}) as { kind?: unknown; customerId?: unknown };
  if (d.kind !== "follow-up" || typeof d.customerId !== "string") return null;
  if (!db.get("SELECT 1 AS x FROM customer WHERE id = ?", [d.customerId]))
    return null;
  return open(selectTab(start, "customers"), {
    screen: "customer",
    id: d.customerId,
  });
}

// --- The weekly Backup reminder (spec section 11) ---

/** The Backup reminder shows at 09:00, once a week. */
export const BACKUP_HOUR = 9;
/** A Backup older than this, with changes since, is due. */
export const BACKUP_DAYS = 7;
/** How many weekly reminders are set ahead; the next open or change sets them again. */
const WEEKS_AHEAD = 4;

// Tables that are not the User's records: logs, the install row, the update
// check, the Backup answers themselves, and the Review's period rows (written
// by Mhizha when it opens after a period ends; the User's answers and the
// adjustments are in other tables), and the Restore records (a Restore brings
// back what the Backup holds; numbers issued after it move document_counter).
// A change to them is no reason to back up, so it does not move the time of
// the last change (src/db/steps.ts keeps that time; a new table of records
// gets its triggers with movesLastChange).
export const NOT_RECORDS: ReadonlySet<string> = new Set([
  "install",
  "upgrade_log",
  "error_log",
  "check_log",
  "update_check",
  "backup",
  "review_period",
  "restore",
  "restore_missing",
]);

/** When the User's records last changed (UTC, ISO 8601): one stored value. Null before any record. */
export function lastRecordChange(db: Db): string | null {
  const at = db.get("SELECT at FROM records_changed")?.at;
  return at == null ? null : String(at);
}

type Since = { lastBackup: PlainDate | null; from: number; changed: boolean };

/** The last Backup the User said was saved (or, before one, when Mhizha was first opened) and whether any record changed after it. */
function sinceLastBackup(db: Db): Since {
  const saved = db.get(
    "SELECT made_at, backup_date FROM backup WHERE saved = 1 ORDER BY rowid DESC LIMIT 1",
  );
  const from = saved
    ? Date.parse(String(saved.made_at))
    : Date.parse(
        String(
          db.get("SELECT first_opened_at FROM install ORDER BY rowid LIMIT 1")
            ?.first_opened_at,
        ),
      );
  const last = lastRecordChange(db);
  return {
    lastBackup: saved ? String(saved.backup_date) : null,
    from,
    changed: last !== null && last > new Date(from).toISOString(),
  };
}

/** `due`: records changed since the last Backup and it is more than 7 days old (Needs you shows it). `lastBackup`: its date, null before the first. */
export type BackupReminder = { due: boolean; lastBackup: PlainDate | null };

export function backupReminder(db: Db, clock: () => number): BackupReminder {
  const s = sinceLastBackup(db);
  return {
    due: s.changed && clock() - s.from > BACKUP_DAYS * DAY,
    lastBackup: s.lastBackup,
  };
}

/**
 * The weekly reminders: the first 09:00 more than 7 days after the last
 * Backup, then a week apart. Counted from the Backup, not from now, so
 * working them out again on every open never adds reminders.
 */
function backups(db: Db, now: number): PlannedReminder[] {
  const s = sinceLastBackup(db);
  if (!s.changed) return [];
  const body = s.lastBackup
    ? `Your records have changed since your last Backup on ${longDate(s.lastBackup)}. Open Mhizha to make a new one.`
    : "Your records have changed and you have not made a Backup yet. Open Mhizha to make one.";
  let day = addDays(todayAt(s.from), BACKUP_DAYS);
  if (harareTime(day, BACKUP_HOUR) <= s.from + BACKUP_DAYS * DAY)
    day = addDays(day, 1);
  while (harareTime(day, BACKUP_HOUR) <= now) day = addDays(day, BACKUP_DAYS);
  return Array.from({ length: WEEKS_AHEAD }, (_, i): PlannedReminder => {
    const date = addDays(day, i * BACKUP_DAYS);
    return {
      id: `backup-${date}`,
      kind: "backup",
      at: harareTime(date, BACKUP_HOUR),
      title: "Time to make a Backup",
      body,
    };
  });
}

/**
 * What the plan is worked out from, as one value: the time of the last change
 * to the records and the last saved Backup. While it stays the same, the
 * reminders already set are still right.
 */
export function remindersSetFrom(db: Db): string {
  const backup = db.get(
    "SELECT made_at FROM backup WHERE saved = 1 ORDER BY rowid DESC LIMIT 1",
  )?.made_at;
  return `${lastRecordChange(db) ?? ""}|${backup == null ? "" : String(backup)}`;
}

/** Every notification to set now, soonest first. */
export function reminderPlan(db: Db, clock: () => number): PlannedReminder[] {
  const now = clock();
  return [...followUps(db, now), ...backups(db, now)].sort(
    (a, b) => a.at - b.at,
  );
}
