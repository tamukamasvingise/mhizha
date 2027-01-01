import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type Db } from "../db";
import { nodePlatform } from "../db/node";
import type { SqlPlatform } from "../db/sql";
import { emptyBusiness, saveBusinessDetails, startNew } from "../setup/store";
import { countingBytes } from "../testing";
import { todayAt } from "../dates";
import {
  backupFileName,
  backupLine,
  backupStatus,
  makeBackup,
  type Sink,
} from ".";
import { backupKey, openBackupFile } from "./format";
import {
  chooseFolder,
  copyIfDue,
  folderNameOf,
  copyLine,
  copyState,
  KEEP_COPIES,
  stopCopies,
  type BackupFolder,
} from "./copies";
import { memorySource, nodeAes, nodeFolder } from "./node";

// Copies of backups to a folder the User picked once (a memory card, or a
// cloud folder on the phone): after changes, at most once a day.

const harare = (date: string, time = "12:00") =>
  Date.parse(`${date}T${time}:00+02:00`);
const PASSWORD = "a good password";

let clock = harare("2026-12-01");
let platform: SqlPlatform;
let db: Db;
let dir: string;
let folder: BackupFolder;

beforeEach(() => {
  clock = harare("2026-12-01");
  platform = nodePlatform();
  const opened = openDatabase({
    platform,
    appVersion: "1.0.0",
    random: countingBytes,
    clock: () => clock,
  });
  if (!opened.ok) throw new Error(opened.problem);
  db = opened.db;
  startNew(db, "2026-12-01");
  dir = mkdtempSync(join(tmpdir(), "mhizha-folder-"));
  folder = nodeFolder(dir);
});

const key = backupKey(PASSWORD, countingBytes, 1000);
const backUp = (sink: Sink) =>
  makeBackup({
    db,
    platform,
    readDatabaseFile: async (path) => new Uint8Array(readFileSync(path)),
    readFile: async () => new Uint8Array(),
    key,
    aes: nodeAes,
    random: countingBytes,
    sink,
    clock: () => clock,
  });
const copy = (f: BackupFolder = folder) =>
  copyIfDue({ db, folder: f, backUp, clock: () => clock });
const change = (name = `Business ${clock}`) =>
  saveBusinessDetails(db, { ...emptyBusiness(), name }, todayAt(clock));
const at = (date: string, time?: string) => void (clock = harare(date, time));
const copies = () =>
  readdirSync(dir)
    .filter((n) => n.startsWith("Mhizha backup"))
    .sort();

describe("Copies of backups to a folder", () => {
  it("makes none until a folder is picked", async () => {
    change();
    expect(await copy()).toBe("not-due");
    expect(copyState(db).folder).toBeNull();
  });

  it("picking a folder once makes a copy there after the next change, then at most once a day", async () => {
    chooseFolder(db, "content://folder", "Mhizha backups");
    change();
    expect(await copy()).toBe("made");
    expect(copies()).toEqual([backupFileName(clock)]);

    // Another change the same day waits for tomorrow.
    at("2026-12-01", "18:00");
    change();
    expect(await copy()).toBe("not-due");
    // Tomorrow, with that change waiting, a copy is made.
    at("2026-12-02", "08:00");
    expect(await copy()).toBe("made");
    // The next day, with no change, there is nothing to copy.
    at("2026-12-03");
    expect(await copy()).toBe("not-due");
    expect(copies()).toHaveLength(2);
  });

  it("the copy is a whole Backup that opens with the backup password", async () => {
    chooseFolder(db, "content://folder", "Mhizha backups");
    change("Demo Building Services");
    await copy();
    const file = await openBackupFile(
      memorySource(new Uint8Array(readFileSync(join(dir, copies()[0]!)))),
    );
    const names: string[] = [];
    for await (const e of file.entries(file.unlock(PASSWORD), nodeAes))
      names.push(e.name);
    expect(names).toEqual(["backup.json", "database"]);
  });

  it("keeps the last few copies and nothing else is touched", async () => {
    writeFileSync(join(dir, "Holiday photo.jpg"), "x");
    chooseFolder(db, "content://folder", "Mhizha backups");
    const days = [
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
    ];
    for (const d of days) {
      at(d);
      change();
      expect(await copy()).toBe("made");
    }
    expect(copies()).toEqual(
      days.slice(-KEEP_COPIES).map((d) => backupFileName(harare(d))),
    );
    expect(existsSync(join(dir, "Holiday photo.jpg"))).toBe(true);
  });

  it("a copy counts as a saved backup: Settings shows when it was made", async () => {
    chooseFolder(db, "content://folder", "Mhizha backups");
    expect(copyLine(copyState(db))).toBe("No copy yet.");
    at("2026-12-01", "14:30");
    change();
    await copy();
    expect(copyState(db)).toMatchObject({
      folderName: "Mhizha backups",
      problem: null,
    });
    expect(copyLine(copyState(db))).toBe("Last copy 1 December 2026, 14:30");
    expect(backupStatus(db)).toEqual({ lastBackup: "2026-12-01", saved: true });
  });

  it("says plainly when the folder is gone, and picking it again puts it right", async () => {
    chooseFolder(db, "content://folder", "Mhizha backups");
    change();
    rmSync(dir, { recursive: true });
    expect(await copy()).toBe("gone");
    expect(copyState(db).problem).toBe("gone");
    expect(copyLine(copyState(db))).toBe(
      "Can't find the folder for copies. Pick it again.",
    );
    expect(backupLine(backupStatus(db), copyState(db))).toBe(
      "Not backed up yet. Mhizha can't find the folder for copies.",
    );

    dir = mkdtempSync(join(tmpdir(), "mhizha-folder-"));
    folder = nodeFolder(dir);
    chooseFolder(db, "content://other", "New folder");
    expect(copyState(db).problem).toBeNull();
    expect(await copy()).toBe("made");
  });

  it("a copy that fails leaves no part file, keeps the older copies, and tries again next time", async () => {
    chooseFolder(db, "content://folder", "Mhizha backups");
    change();
    await copy();
    at("2026-12-02");
    change();
    const failing: BackupFolder = {
      ...folder,
      write: (name, fill) =>
        folder.write(name, async (sink) => {
          await fill(sink);
          throw new Error("database or disk is full");
        }),
    };
    expect(await copy(failing)).toBe("failed");
    expect(copies()).toEqual([backupFileName(harare("2026-12-01"))]);
    expect(copyState(db).problem).toBe("failed");
    expect(copyLine(copyState(db))).toBe(
      "The last copy could not be made. Try again, or send a problem report. Last copy 1 December 2026, 12:00",
    );
    expect(db.errorLog().at(-1)?.place).toBe("backup: copy to the folder");
    expect(await copy()).toBe("made");
    expect(copyState(db).problem).toBeNull();
  });

  it("stopping copies forgets the folder and keeps the copies there", async () => {
    chooseFolder(db, "content://folder", "Mhizha backups");
    change();
    await copy();
    stopCopies(db);
    expect(copyState(db).folder).toBeNull();
    at("2026-12-02");
    change();
    expect(await copy()).toBe("not-due");
    expect(copies()).toHaveLength(1);
  });
});

describe("The folder name shown", () => {
  it("is the folder on the phone or memory card, from its Android address", () => {
    expect(
      folderNameOf(
        "content://com.android.externalstorage.documents/tree/primary%3ADocuments%2FMhizha",
      ),
    ).toBe("Documents/Mhizha");
    expect(
      folderNameOf(
        "content://com.android.externalstorage.documents/tree/1A2B-3C4D%3ABackups",
      ),
    ).toBe("Backups");
    expect(
      folderNameOf(
        "content://com.android.externalstorage.documents/tree/primary%3A",
      ),
    ).toBe("The folder you picked");
  });
});
