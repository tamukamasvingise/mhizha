// Restore (spec section 11): replaces the records on this phone with those in
// a Backup. Plain TypeScript over `Db` and `SqlPlatform`; the phone's files
// and AES come in from expo.ts (restore side) and node.ts in tests.
//
// The steps, as the Restore screen takes them:
//   1. openBackupFile, then file.unlock(password)   (format.ts)
//   2. unpackBackup: every entry into a staging place (the database as
//      STAGED_DATABASE beside the records, kept files in StagedFiles), then the
//      staged database opened with openDatabase, so an older Backup is
//      upgraded with the normal steps and a newer one refused. Nothing on the
//      phone has changed yet; the preview is read from the staged records.
//   3. lastIssuedAfter: the User's last number of each type issued after the
//      Backup, checked.
//   4. finishRestore: the numbers and the Restore recorded in the staged
//      records, a safety copy of the records here now (BEFORE_RESTORE), the
//      staged records put in their place, the kept files moved in, then the
//      records opened again and the ledger checks run.
// discardUnpacked throws the staging away if the User stops before step 4.
import {
  DATABASE_NAME,
  openDatabase,
  steps as appSteps,
  uuidv7,
  type Db,
  type OpenResult,
  type Row,
} from "../db";
import type { SqlPlatform } from "../db/sql";
import type { RandomBytes } from "../db/uuid";
import { checkOnOpen, type CheckRun } from "../health/checks";
import { longDate, todayAt, type PlainDate } from "../dates";
import { businessDetails } from "../setup/store";
import {
  numbers,
  DOCUMENT_TYPES,
  formatNumber,
  MAX_STARTING_NUMBER,
  type DocumentType,
} from "../numbers";
import { BackupError, type Aes, type BackupFile } from "./format";
import { fromUtf8 } from "./kdf";
import { recordBackupAnswer, type BackupInfo } from ".";

/** The Backup's database while it is being restored, beside the records. */
export const STAGED_DATABASE = "mhizha-restore.db";
/** The safety copy of the records a Restore replaced. One is kept, until the next Restore. */
export const BEFORE_RESTORE = "mhizha.db.before-restore";
/** The restored records, written beside the records here before they take their place. */
const RESTORING = "mhizha.db.restoring";

/** Where a Backup's kept files wait until the Restore is finished. */
export interface StagedFiles {
  /** Empties the staging place. */
  clear(): Promise<void>;
  /** Stages one file, by its path under the app's document folder. */
  put(path: string, bytes: Uint8Array): Promise<void>;
  /** Moves every staged file to its path under the document folder. A file already there is kept (files are never overwritten). */
  commit(): Promise<void>;
}

/** What opening records needs. */
export type RecordsIo = {
  /** Where the database files live. */
  platform: SqlPlatform;
  appVersion: string;
  random: RandomBytes;
  clock: () => number;
};

export type RestoreIo = RecordsIo & {
  /** Writes a database file, by the absolute path `platform.pathOf` gives. */
  writeDatabaseFile(path: string, bytes: Uint8Array): Promise<void>;
  files: StagedFiles;
  aes: Aes;
};

/** The last number of one type in the Backup. */
export type LastNumber = {
  type: DocumentType;
  /** "Invoices" */
  name: string;
  prefix: string;
  /** The last number Issued, or null if none of this type was. */
  last: number | null;
  /** "INV-0044", or "None yet". */
  shown: string;
  /** The number the next Document of this type gets, if none were issued after the Backup. */
  firstAfter: number;
};

/** What the Backup holds, shown before the User taps Restore. */
export type RestorePreview = {
  business: string;
  /** When the Backup was made, UTC, ISO 8601. */
  madeAt: string;
  /** The Backup's date in Harare. */
  backupDate: PlainDate;
  customers: number;
  /** Issued Documents of every type (a Quotation and its Revisions count once). */
  documents: number;
  lastNumbers: LastNumber[];
};

/** A Backup read into the staging place. `db` is the staged records: read only until finishRestore. */
export type Unpacked = {
  info: BackupInfo;
  db: Db;
  preview: RestorePreview;
  upgraded: boolean;
};

export const RESTORE_FAILED =
  "Mhizha could not restore. Nothing changed. Try again, or send a problem report.";

/** A Restore did not happen. The message is plain words for the User; the cause is in the error log. */
export class RestoreFailure extends Error {
  constructor(message = RESTORE_FAILED) {
    super(message);
    this.name = "RestoreFailure";
  }
}

/** A kept file's path: relative, plain names, no way out of the document folder. */
const SAFE_PATH =
  /^(?!.*(^|\/)\.\.?(\/|$))[A-Za-z0-9 ._()-]+(\/[A-Za-z0-9 ._()-]+)*$/;

/**
 * Reads the whole Backup into the staging place and opens its records there,
 * upgraded if older. Throws BackupError ('too-new', 'damaged', ...) or
 * RestoreFailure; nothing is left staged then.
 */
export async function unpackBackup(
  file: BackupFile,
  key: Uint8Array,
  io: RestoreIo,
): Promise<Unpacked> {
  const { platform } = io;
  platform.remove(STAGED_DATABASE);
  await io.files.clear();
  let info: BackupInfo | null = null;
  let database = false;
  try {
    for await (const e of file.entries(key, io.aes)) {
      if (!info) {
        info = backupInfo(e.name, e.bytes);
        if (info.dbVersion > appSteps.length) throw new BackupError("too-new");
      } else if (e.name === "database") {
        await io.writeDatabaseFile(platform.pathOf(STAGED_DATABASE), e.bytes);
        database = true;
      } else if (
        e.name.startsWith("files/") &&
        SAFE_PATH.test(e.name.slice("files/".length))
      ) {
        await io.files.put(e.name.slice("files/".length), e.bytes);
      } else {
        throw new BackupError("damaged");
      }
    }
    if (!info || !database) throw new BackupError("damaged");

    return { info, ...openStaged(io, info) };
  } catch (e) {
    platform.remove(STAGED_DATABASE);
    platform.remove(`${STAGED_DATABASE}.before-upgrade`);
    await io.files.clear().catch(() => undefined);
    if (e instanceof BackupError || e instanceof RestoreFailure) throw e;
    throw new RestoreFailure(BACKUP_UNREADABLE);
  }
}

/** The records the Backup's database entry holds, written as STAGED_DATABASE: opened (upgraded if older) and previewed. */
export function openStaged(
  io: RecordsIo,
  info: BackupInfo,
): Omit<Unpacked, "info"> {
  const opened = openDatabase({
    platform: io.platform,
    name: STAGED_DATABASE,
    appVersion: io.appVersion,
    random: io.random,
    clock: io.clock,
  });
  if (!opened.ok) {
    opened.db?.close();
    throw opened.problem === "too-new"
      ? new BackupError("too-new")
      : new RestoreFailure(BACKUP_UNREADABLE);
  }
  const db = opened.db;
  try {
    if (String(db.get("PRAGMA quick_check")?.quick_check) !== "ok")
      throw new BackupError("damaged");
    return {
      db,
      preview: previewOf(db, info),
      upgraded: opened.upgraded !== null,
    };
  } catch (e) {
    db.close();
    throw e;
  }
}

const BACKUP_UNREADABLE =
  "Mhizha could not read this backup. Make sure the phone has free space, then try again.";

function backupInfo(name: string, bytes: Uint8Array): BackupInfo {
  if (name !== "backup.json") throw new BackupError("damaged");
  let info: BackupInfo;
  try {
    info = JSON.parse(fromUtf8(bytes)) as BackupInfo;
  } catch {
    throw new BackupError("damaged");
  }
  if (info.app !== "Mhizha") throw new BackupError("not-a-backup");
  if (
    typeof info.dbVersion !== "number" ||
    typeof info.madeAt !== "string" ||
    Number.isNaN(Date.parse(info.madeAt))
  )
    throw new BackupError("damaged");
  return info;
}

function previewOf(db: Db, info: BackupInfo): RestorePreview {
  const madeAt = new Date(Date.parse(info.madeAt)).toISOString();
  return {
    business: businessDetails(db)?.name ?? "",
    madeAt,
    backupDate: todayAt(Date.parse(madeAt)),
    customers: Number(db.get("SELECT count(*) AS n FROM customer")?.n ?? 0),
    documents: Number(
      db.get(
        "SELECT count(*) AS n FROM (SELECT DISTINCT type, number FROM document WHERE number IS NOT NULL)",
      )?.n ?? 0,
    ),
    lastNumbers: numbers(db)
      .counters()
      .map((c) => ({
        type: c.type,
        name: DOCUMENT_TYPES[c.type].plural,
        prefix: c.prefix,
        last: c.lastNumber,
        shown:
          c.lastNumber == null
            ? "None yet"
            : formatNumber(c.prefix, c.lastNumber),
        firstAfter: c.next,
      })),
  };
}

/** Throws the staging away: the User stopped before Restore. */
export async function discardUnpacked(
  u: Unpacked | null,
  io: RestoreIo,
): Promise<void> {
  try {
    u?.db.close();
  } catch {
    // Already closed.
  }
  io.platform.remove(STAGED_DATABASE);
  await io.files.clear().catch(() => undefined);
}

export type LastIssued = Partial<Record<DocumentType, number>>;
export type LastIssuedCheck =
  | { ok: true; lastIssued: LastIssued }
  | { ok: false; problems: Partial<Record<DocumentType, string>> };

/**
 * "Did you issue any Documents after <backup date>? Enter the last number of
 * each type you issued." Blank means none. A number may be typed alone, with
 * zeros or with its prefix ("47", "0047", "INV-0047").
 */
export function lastIssuedAfter(
  preview: RestorePreview,
  typed: Partial<Record<DocumentType, string>>,
): LastIssuedCheck {
  const lastIssued: LastIssued = {};
  const problems: Partial<Record<DocumentType, string>> = {};
  for (const l of preview.lastNumbers) {
    let text = (typed[l.type] ?? "").trim();
    if (!text) continue;
    if (text.toUpperCase().startsWith(`${l.prefix.toUpperCase()}-`))
      text = text.slice(l.prefix.length + 1);
    const n = /^\d{1,6}$/.test(text) ? Number(text) : NaN;
    if (!Number.isInteger(n) || n < 1 || n > MAX_STARTING_NUMBER)
      problems[l.type] =
        `Enter a whole number, like ${formatNumber(l.prefix, l.firstAfter)}.`;
    else if (n < l.firstAfter)
      problems[l.type] =
        l.last != null && n <= l.last
          ? `${formatNumber(l.prefix, l.last)} is in the backup already. Enter a later number, or leave it blank.`
          : `${l.name} start at ${formatNumber(l.prefix, l.firstAfter)}. Enter that or a later number, or leave it blank.`;
    else lastIssued[l.type] = n;
  }
  return Object.keys(problems).length
    ? { ok: false, problems }
    : { ok: true, lastIssued };
}

export type RestoreDone =
  | { ok: true; db: Db; checks: CheckRun }
  /** `db` is the records on the phone now (as they were, unless only the last steps failed), opened again. */
  | { ok: false; message: string; db: Db | null };

/**
 * Restores: the records (replaceRecords), then the kept files moved in.
 * `current` is closed either way; use the `db` returned.
 */
export async function finishRestore(o: {
  unpacked: Unpacked;
  lastIssued: LastIssued;
  current: Db | null;
  io: RestoreIo;
}): Promise<RestoreDone> {
  const done = replaceRecords(o);
  if (!done.ok) {
    await o.io.files.clear().catch(() => undefined);
    return done;
  }
  try {
    await o.io.files.commit();
  } catch (e) {
    // The records are restored; a kept file that did not arrive is logged by the error, and its PDF can be made again.
    done.db.logError("restore: kept files", e);
  }
  return done;
}

/**
 * Records the numbers issued after the Backup and the Restore in the staged
 * records, keeps a safety copy of `current`, puts the staged records in its
 * place, then opens them and runs the ledger checks. Kept files are not
 * touched. `current` is closed either way; use the `db` returned.
 */
export function replaceRecords(o: {
  unpacked: Unpacked;
  lastIssued: LastIssued;
  current: Db | null;
  io: RecordsIo;
}): RestoreDone {
  const { unpacked, current, io } = o;
  const { platform } = io;
  const staged = unpacked.db;
  const dropStaged = () => {
    try {
      staged.close();
    } catch {
      // Already closed.
    }
    platform.remove(STAGED_DATABASE);
  };
  const open = () =>
    openDatabase({
      platform,
      appVersion: io.appVersion,
      random: io.random,
      clock: io.clock,
    });
  const failed = (place: string, e: unknown, db: Db | null): RestoreDone => {
    db?.logError(`restore: ${place}`, e);
    return { ok: false, message: RESTORE_FAILED, db };
  };

  // 1. The numbers and the Restore, in the staged records. Nothing here has changed yet.
  try {
    recordRestore(
      staged,
      unpacked,
      o.lastIssued,
      io.clock(),
      phoneRow(current, io),
    );
  } catch (e) {
    dropStaged();
    return failed("record the numbers", e, current);
  }

  // 2. The safety copy of the records here now.
  try {
    if (current) {
      platform.remove(BEFORE_RESTORE);
      current.run("VACUUM INTO ?", [platform.pathOf(BEFORE_RESTORE)]);
      const copy = platform.open(BEFORE_RESTORE);
      try {
        if (String(copy.get("PRAGMA quick_check")?.quick_check) !== "ok")
          throw new Error("safety copy check failed");
      } finally {
        copy.close();
      }
    }
  } catch (e) {
    platform.remove(BEFORE_RESTORE);
    dropStaged();
    return failed("safety copy", e, current);
  }

  // 3. The staged records written beside the records here and checked, then
  // renamed into their place. Writing is the step a full phone can fail, and
  // the records here are untouched until it has worked; the rename needs no
  // free space. Then the records here are never deleted before their
  // replacement is whole.
  try {
    platform.remove(RESTORING);
    staged.run("VACUUM INTO ?", [platform.pathOf(RESTORING)]);
    const copy = platform.open(RESTORING);
    try {
      if (String(copy.get("PRAGMA quick_check")?.quick_check) !== "ok")
        throw new Error("restored records check failed");
    } finally {
      copy.close();
    }
  } catch (e) {
    platform.remove(RESTORING);
    dropStaged();
    return failed("write the restored records", e, current);
  }
  dropStaged();
  current?.close();
  try {
    platform.replace(RESTORING, DATABASE_NAME);
  } catch (e) {
    platform.remove(RESTORING);
    return failed("replace the records", e, open().db);
  }

  // 4. The records opened, and the ledger checks run on them.
  const opened: OpenResult = open();
  if (!opened.ok) return { ok: false, message: opened.message, db: opened.db };
  return { ok: true, db: opened.db, checks: checkOnOpen(opened.db) };
}

/** This phone's row, to keep in place of the Backup's: a new one when there are no records here. */
function phoneRow(current: Db | null, io: RecordsIo): Row {
  const row = current?.get("SELECT * FROM this_phone");
  return (
    row ?? {
      one_row: 1,
      id: uuidv7(io.clock(), io.random),
      backup_folder: null,
      backup_folder_name: null,
      copy_made_at: null,
      copy_problem: null,
    }
  );
}

function recordRestore(
  db: Db,
  u: Unpacked,
  lastIssued: LastIssued,
  now: number,
  phone: Row,
) {
  db.transaction(() => {
    const fromPhone = thisPhone(db);
    const columns = Object.keys(phone);
    db.run("DELETE FROM this_phone");
    db.run(
      `INSERT INTO this_phone (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`,
      Object.values(phone),
    );
    const restoreId = db.insert("restore", {
      from_phone: fromPhone,
      restored_at: new Date(now).toISOString(),
      restore_date: todayAt(now),
      backup_made_at: u.preview.madeAt,
      backup_date: u.preview.backupDate,
      backup_app_version: String(u.info.appVersion ?? ""),
      backup_db_version: u.info.dbVersion,
    });
    for (const l of u.preview.lastNumbers) {
      const n = lastIssued[l.type];
      if (n == null) continue;
      if (n < l.firstAfter)
        throw new Error(`last number of ${l.type} is in the backup already`);
      numbers(db).skipTo(l.type, n, new Date(now).toISOString());
      db.insert("restore_missing", {
        restore_id: restoreId,
        type: l.type,
        prefix: l.prefix,
        first_number: l.firstAfter,
        last_number: n,
      });
    }
    // The Backup restored is saved somewhere safe: it is the last backup.
    recordBackupAnswer(db, true, Date.parse(u.preview.madeAt));
  });
}

/** A run of numbers issued after a Backup and not in the app, from a Restore. For the Review (ticket 19). */
export type MissingNumbers = {
  type: DocumentType;
  prefix: string;
  first: number;
  last: number;
  backupDate: PlainDate;
};

export function missingNumbers(db: Db): MissingNumbers[] {
  return db
    .all(
      `SELECT m.type, m.prefix, m.first_number, m.last_number, r.backup_date FROM restore_missing m
       JOIN restore r ON r.id = m.restore_id ORDER BY m.rowid`,
    )
    .map((r) => ({
      type: r.type as DocumentType,
      prefix: String(r.prefix),
      first: Number(r.first_number),
      last: Number(r.last_number),
      backupDate: String(r.backup_date),
    }));
}

// --- Two phones with the same records ---

/** This phone's ID: it stays with the phone, not with the records, when a Backup is restored. */
export function thisPhone(db: Db): string {
  return String(db.get("SELECT id FROM this_phone")?.id);
}

/** When the records here and in the Backup were last the same, if both have changed since. */
export type BothChanged = { since: PlainDate };

/** The warning when this phone and the Backup's phone have both changed the same records. */
export function bothChangedText(b: BothChanged): string {
  return `This Backup and this phone both changed since ${longDate(b.since)}. Restoring loses this phone's changes.`;
}

/**
 * Whether the Backup is from another phone that uses the same records, and
 * both phones have changed them since they were last the same: restoring
 * would lose the changes made here. They were last the same at the latest
 * Restore on either phone of a Backup from the other. Null otherwise.
 */
export function changedOnBothPhones(
  current: Db | null,
  u: Unpacked,
): BothChanged | null {
  if (!current || current.installId !== u.db.installId) return null;
  const here = thisPhone(current);
  const there = thisPhone(u.db);
  if (here === there) return null;
  const last =
    "SELECT restored_at, backup_made_at FROM restore WHERE from_phone = ? ORDER BY rowid DESC LIMIT 1";
  const fromThere = current.get(last, [there]);
  const fromHere = u.db.get(last, [here]);
  // Each phone's own time of that moment: when it restored, or when it made the Backup the other restored.
  const points = [
    ...(fromThere
      ? [
          {
            here: String(fromThere.restored_at),
            there: String(fromThere.backup_made_at),
          },
        ]
      : []),
    ...(fromHere
      ? [
          {
            here: String(fromHere.backup_made_at),
            there: String(fromHere.restored_at),
          },
        ]
      : []),
  ].sort((a, b) => (a.here < b.here ? 1 : -1));
  const same = points[0];
  if (!same) return null;
  const changed = (db: Db, since: string) =>
    String(db.get("SELECT at FROM records_changed")?.at ?? "") > since;
  return changed(current, same.here) && changed(u.db, same.there)
    ? { since: todayAt(Date.parse(same.here)) }
    : null;
}
