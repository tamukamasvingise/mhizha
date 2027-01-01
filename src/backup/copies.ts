// Copies of backups to a folder (spec, Backups off the phone): the User picks
// a folder once, with Android's folder picker; it can be on a memory card or
// a cloud folder on the phone (the cloud app sends it on; Mhizha makes no
// network calls). After changes, at most once a day, the latest Backup is
// written there and the last few are kept. Plain TypeScript over `Db`; the
// folder itself comes in from expo.ts (node.ts in tests). The folder and the
// last copy are kept in `this_phone`, which a Restore leaves as it is.
import type { Db } from "../db";
import { longDateTime, todayAt } from "../dates";
import { backupFileName, recordBackupAnswer, type Sink } from ".";

/** How many copies are kept in the folder. Older ones are deleted. */
export const KEEP_COPIES = 3;

/** The folder the User picked. Only files named like a Backup are ever deleted there. */
export interface BackupFolder {
  exists(): boolean;
  /** The names of the files in the folder. */
  list(): string[];
  /** Writes a new file, filled by `fill`. On a failure the caller removes what was written. */
  write(name: string, fill: (sink: Sink) => Promise<void>): Promise<void>;
  remove(name: string): void;
}

export type CopyProblem = "gone" | "failed";

export type CopyState = {
  /** The folder's address, or null when no folder is picked. */
  folder: string | null;
  folderName: string | null;
  /** When the last copy was written there, UTC, ISO 8601. */
  lastCopy: string | null;
  /** Why the last try failed, or null. */
  problem: CopyProblem | null;
};

export function copyState(db: Db): CopyState {
  const r = db.get(
    "SELECT backup_folder, backup_folder_name, copy_made_at, copy_problem FROM this_phone",
  );
  const text = (v: unknown) => (v == null ? null : String(v));
  return {
    folder: text(r?.backup_folder),
    folderName: text(r?.backup_folder_name),
    lastCopy: text(r?.copy_made_at),
    problem: text(r?.copy_problem) as CopyProblem | null,
  };
}

/**
 * A folder's name to show, from its Android address: "Documents/Mhizha" for
 * content://…/tree/primary%3ADocuments%2FMhizha.
 */
export function folderNameOf(address: string): string {
  const tree =
    address.split("/tree/")[1] ?? address.split("/").pop() ?? address;
  let name: string;
  try {
    name = decodeURIComponent(tree.split("/")[0] ?? tree);
  } catch {
    name = tree;
  }
  name = name.replace(/^[^:]*:/, "");
  return name || "The folder you picked";
}

/** The User picked a folder: copies go there from now on, starting with the next check. */
export function chooseFolder(db: Db, address: string, name: string): void {
  db.run(
    "UPDATE this_phone SET backup_folder = ?, backup_folder_name = ?, copy_made_at = NULL, copy_problem = NULL",
    [address, name],
  );
}

/** No more copies. The copies already in the folder stay there. */
export function stopCopies(db: Db): void {
  db.run(
    "UPDATE this_phone SET backup_folder = NULL, backup_folder_name = NULL, copy_made_at = NULL, copy_problem = NULL",
  );
}

/** A folder is picked, the records changed after the last copy, and no copy was made today. */
export function copyDue(db: Db, now: number): boolean {
  const s = copyState(db);
  if (!s.folder) return false;
  const changed = db.get("SELECT at FROM records_changed")?.at;
  if (changed == null) return false;
  if (!s.lastCopy) return true;
  return (
    String(changed) > s.lastCopy &&
    todayAt(now) !== todayAt(Date.parse(s.lastCopy))
  );
}

const COPY_NAME = /^Mhizha backup \d{4}-\d{2}-\d{2} \d{2}-\d{2}\.mhizha$/;

/** The copies to delete so the newest KEEP_COPIES stay. Other files are never touched. */
export function oldCopies(names: string[]): string[] {
  return names
    .filter((n) => COPY_NAME.test(n))
    .sort()
    .slice(0, -KEEP_COPIES);
}

export type CopyResult = "not-due" | "made" | "gone" | "failed";

/**
 * Writes a copy of the latest Backup to the folder if one is due, then
 * deletes the oldest copies. A copy that fails leaves no part file and the
 * older copies as they were; the next check tries again.
 */
export async function copyIfDue(o: {
  db: Db;
  folder: BackupFolder;
  /** Writes one whole Backup to the sink (makeBackup). */
  backUp: (sink: Sink) => Promise<unknown>;
  clock: () => number;
}): Promise<CopyResult> {
  const { db, folder } = o;
  const now = o.clock();
  if (!copyDue(db, now)) return "not-due";
  const problem = (p: CopyProblem): CopyResult => {
    db.run("UPDATE this_phone SET copy_problem = ?", [p]);
    return p;
  };
  if (!folderThere(folder)) return problem("gone");
  const name = backupFileName(now);
  try {
    await folder.write(name, async (sink) => void (await o.backUp(sink)));
  } catch (e) {
    db.logError("backup: copy to the folder", e);
    try {
      folder.remove(name);
    } catch {
      // Nothing was written, or the folder is gone.
    }
    return problem(folderThere(folder) ? "failed" : "gone");
  }
  for (const old of oldCopies(folder.list())) {
    try {
      folder.remove(old);
    } catch (e) {
      db.logError("backup: delete an old copy", e);
    }
  }
  db.transaction(() => {
    db.run("UPDATE this_phone SET copy_made_at = ?, copy_problem = NULL", [
      new Date(now).toISOString(),
    ]);
    // A copy off the phone is a saved Backup: the weekly reminder counts from it.
    recordBackupAnswer(db, true, now);
  });
  return "made";
}

function folderThere(folder: BackupFolder): boolean {
  try {
    return folder.exists();
  } catch {
    return false;
  }
}

/** What Settings says under the folder for copies. */
export function copyLine(s: CopyState): string {
  const last = s.lastCopy ? `Last copy ${longDateTime(s.lastCopy)}` : null;
  if (s.problem === "gone")
    return "Can't find the folder for copies. Pick it again.";
  if (s.problem === "failed")
    return [
      "The last copy could not be made. Try again, or send a problem report.",
      last,
    ]
      .filter(Boolean)
      .join(" ");
  return last ?? "No copy yet.";
}
