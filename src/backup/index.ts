// Back up (spec section 11): one password-locked file holding every record,
// logo, signature and setting. Plain TypeScript over `Db`; the phone's files, AES
// and Share menu come in from expo.ts. The file's layout is in format.ts.
//
// What a Backup holds, as entries in this order:
//   backup.json   BackupInfo: which app and database version made it, and when
//   database      the whole database, copied with VACUUM INTO (every table,
//                 so tables added by later upgrade steps are carried as they are)
//   files/<path>  each logo and signature in the `file` table, by its path
//                 under the app's document folder
// PDFs (and CANCELLED copies) are left out, so a Backup does not grow with
// every PDF: their file records are in the database, and each is made again
// from its Document's frozen copy when it is next shared. The Backup is
// streamed to the sink; only one kept file at a time is read whole.
// A Restore (ticket 18) opens the database entry with openDatabase, which
// upgrades an older one and refuses a newer one, and puts each file back at
// its path. An older Backup that still holds PDFs restores them too.
import type { Db } from "../db";
import type { SqlPlatform } from "../db/sql";
import { longDate, todayAt, type PlainDate } from "../dates";
import {
  FORMAT,
  writeBackupFile,
  type Aes,
  type BackupKey,
  type RandomBytes,
  type Sink,
} from "./format";
import { utf8 } from "./kdf";
import type { CopyState } from "./copies";

export {
  BackupError,
  backupKey,
  openBackupFile,
  writeBackupFile,
  FORMAT,
  ITERATIONS,
} from "./format";
export type {
  Aes,
  BackupEntry,
  BackupFile,
  BackupHeader,
  BackupKey,
  BackupProblem,
  Sink,
  Source,
} from "./format";

export const PASSWORD_MIN = 8;

/** What is wrong with a new backup password typed twice, or null when it will do. */
export function passwordProblem(first: string, second: string): string | null {
  if (first.length < PASSWORD_MIN)
    return `Use at least ${PASSWORD_MIN} characters.`;
  if (first !== second)
    return "The two passwords are not the same. Type them again.";
  return null;
}

const two = (n: number) => String(n).padStart(2, "0");

/** "Mhizha backup 2026-11-26 14-30.mhizha", by the time in Harare. */
export function backupFileName(ms: number): string {
  const t = new Date(ms + 2 * 60 * 60 * 1000);
  return `Mhizha backup ${todayAt(ms)} ${two(t.getUTCHours())}-${two(t.getUTCMinutes())}.mhizha`;
}

/** The first entry of every Backup. */
export type BackupInfo = {
  app: "Mhizha";
  format: number;
  appVersion: string;
  /** The database version (`PRAGMA user_version`) of the database entry. */
  dbVersion: number;
  /** When the Backup was made, UTC, ISO 8601. */
  madeAt: string;
  installId: string;
};

export const BACKUP_FAILED = {
  space:
    "The phone is full, so the backup was not made. Free some space, for example by deleting old videos, then try again.",
  other:
    "Mhizha could not make the backup. Try again, or send a problem report.",
} as const;

/** A Backup was not made. The message is plain words for the User; the cause is in the error log. */
export class BackupFailure extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BackupFailure";
  }
}

/** Logs why a Backup failed and gives the plain-words failure to show. */
export function backupFailure(db: Db, error: unknown): BackupFailure {
  if (error instanceof BackupFailure) return error;
  db.logError("backup", error);
  const text = error instanceof Error ? error.message : String(error);
  return new BackupFailure(
    /ENOSPC|no space|disk is full|disk full|SQLITE_FULL|out of space/i.test(
      text,
    )
      ? BACKUP_FAILED.space
      : BACKUP_FAILED.other,
  );
}

export type MakeBackup = {
  db: Db;
  platform: SqlPlatform;
  /** The bytes of a database file, by the absolute path `platform.pathOf` gives. */
  readDatabaseFile(path: string): Promise<Uint8Array>;
  /** The bytes of a kept file, by its path under the app's document folder. */
  readFile(path: string): Promise<Uint8Array>;
  key: BackupKey;
  aes: Aes;
  random: RandomBytes;
  /** Where the Backup file is written. On a failure the caller deletes what it holds. */
  sink: Sink;
  clock: () => number;
};

/** How many kept files went in, and the IDs of any that are missing on the phone (logged). */
export type BackupMade = { files: number; missing: string[] };

const COPY = "mhizha-backup-copy.db";

/**
 * Writes one complete Backup to the sink. Throws a BackupFailure (logged) if
 * it cannot; the sink may then hold part of a file, which the caller deletes.
 */
export async function makeBackup(o: MakeBackup): Promise<BackupMade> {
  const { db } = o;
  try {
    const database = await databaseCopy(o);
    const w = await writeBackupFile({
      key: o.key,
      aes: o.aes,
      random: o.random,
      sink: o.sink,
    });
    const info: BackupInfo = {
      app: "Mhizha",
      format: FORMAT,
      appVersion: db.appVersion,
      dbVersion: db.version,
      madeAt: new Date(o.clock()).toISOString(),
      installId: db.installId,
    };
    await w.add("backup.json", utf8(JSON.stringify(info)));
    await w.add("database", database);
    const made: BackupMade = { files: 0, missing: [] };
    for (const f of db.all(
      "SELECT id, path FROM file WHERE kind <> 'pdf' ORDER BY rowid",
    )) {
      let bytes: Uint8Array;
      try {
        bytes = await o.readFile(String(f.path));
      } catch {
        made.missing.push(String(f.id));
        continue;
      }
      await w.add(`files/${String(f.path)}`, bytes);
      made.files++;
    }
    await w.finish();
    if (made.missing.length)
      db.logError(
        "backup",
        `kept files missing, left out: ${made.missing.join(", ")}`,
      );
    return made;
  } catch (e) {
    throw backupFailure(db, e);
  }
}

/** The whole database as one file's bytes, copied with VACUUM INTO and checked. The copy is deleted. */
async function databaseCopy(o: MakeBackup): Promise<Uint8Array> {
  const { db, platform } = o;
  platform.remove(COPY);
  try {
    db.run("VACUUM INTO ?", [platform.pathOf(COPY)]);
    const copy = platform.open(COPY);
    try {
      const check = String(copy.get("PRAGMA quick_check")?.quick_check);
      if (check !== "ok") throw new Error(`backup copy check: ${check}`);
      if (Number(copy.get("PRAGMA user_version")?.user_version) !== db.version)
        throw new Error("backup copy has the wrong version");
    } finally {
      copy.close();
    }
    return await o.readDatabaseFile(platform.pathOf(COPY));
  } finally {
    platform.remove(COPY);
  }
}

// --- Did you save the backup somewhere safe? ---

/** `lastBackup`: the date of the last Backup the User said was saved. `saved`: the last answer, null before the first. */
export type BackupStatus = {
  lastBackup: PlainDate | null;
  saved: boolean | null;
};

/** Records the answer to "Did you save the backup somewhere safe?" for the Backup made at `madeAt`. */
export function recordBackupAnswer(
  db: Db,
  saved: boolean,
  madeAt: number,
): void {
  db.insert("backup", {
    made_at: new Date(madeAt).toISOString(),
    backup_date: todayAt(madeAt),
    saved: saved ? 1 : 0,
  });
}

export function backupStatus(db: Db): BackupStatus {
  const last = db.get("SELECT saved FROM backup ORDER BY rowid DESC LIMIT 1");
  const yes = db.get(
    "SELECT backup_date FROM backup WHERE saved = 1 ORDER BY rowid DESC LIMIT 1",
  );
  return {
    lastBackup: yes ? String(yes.backup_date) : null,
    saved: last ? last.saved === 1 : null,
  };
}

/** What the Back up row in Settings says under its title. A folder for copies that is gone is said too. */
export function backupLine(s: BackupStatus, copies?: CopyState): string {
  const last = s.lastBackup ? `Last backup ${longDate(s.lastBackup)}` : null;
  const line =
    s.saved === false
      ? last
        ? `Not backed up. ${last}`
        : "Not backed up"
      : (last ?? "Not backed up yet");
  return copies?.folder && copies.problem === "gone"
    ? `${line}. Mhizha can't find the folder for copies.`
    : line;
}
