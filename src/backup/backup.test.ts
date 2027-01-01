import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type Db, type Row } from "../db";
import { nodePlatform } from "../db/node";
import type { SqlPlatform } from "../db/sql";
import { corrections } from "../corrections";
import { documents } from "../documents";
import { noAddress, people } from "../people";
import {
  emptyBusiness,
  saveBusinessDetails,
  saveFile,
  startNew,
} from "../setup/store";
import { saveUser } from "../setup/user";
import { countingBytes } from "../testing";
import {
  BACKUP_FAILED,
  backupFileName,
  backupLine,
  backupStatus,
  makeBackup,
  passwordProblem,
  recordBackupAnswer,
  type BackupInfo,
} from ".";
import { backupKey, openBackupFile, type BackupEntry } from "./format";
import { fromUtf8 } from "./kdf";
import { memorySink, memorySource, nodeAes } from "./node";

const NOW = Date.UTC(2026, 10, 26, 12, 30); // 14:30 in Harare
let clock = NOW;
let platform: SqlPlatform;
let dbDir: string;
let docDir: string;
let db: Db;

function open(p: SqlPlatform): Db {
  const opened = openDatabase({
    platform: p,
    appVersion: "1.0.0",
    random: countingBytes,
    clock: () => clock,
  });
  if (!opened.ok) throw new Error(opened.problem);
  return opened.db;
}

beforeEach(() => {
  clock = NOW;
  dbDir = mkdtempSync(join(tmpdir(), "mhizha-db-"));
  docDir = mkdtempSync(join(tmpdir(), "mhizha-docs-"));
  platform = nodePlatform(dbDir);
  db = open(platform);
});

const key = () => backupKey("a good password", countingBytes, 1000);
const files = () => ({
  readDatabaseFile: async (path: string) => new Uint8Array(readFileSync(path)),
  readFile: async (path: string) =>
    new Uint8Array(readFileSync(join(docDir, path))),
});

function keepFile(
  kind: "logo" | "signature" | "pdf",
  path: string,
  bytes: Uint8Array,
): string {
  const full = join(docDir, path);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, bytes);
  return saveFile(db, { kind, path, checksum: "x", size: bytes.length });
}

async function backUp() {
  const sink = memorySink();
  const made = await makeBackup({
    db,
    platform,
    ...files(),
    key: key(),
    aes: nodeAes,
    random: countingBytes,
    sink,
    clock: () => clock,
  });
  return { made, bytes: sink.bytes() };
}

async function entriesOf(bytes: Uint8Array): Promise<BackupEntry[]> {
  const file = await openBackupFile(memorySource(bytes));
  const out: BackupEntry[] = [];
  for await (const e of file.entries(file.unlock("a good password"), nodeAes))
    out.push(e);
  return out;
}

function everyRow(d: Db): Record<string, Row[]> {
  const tables = d
    .all("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name")
    .map((r) => String(r.name));
  return Object.fromEntries(
    tables.map((t) => [t, d.all(`SELECT * FROM "${t}" ORDER BY rowid`)]),
  );
}

describe("Back up", () => {
  it("names the file by the date and time in Harare", () => {
    expect(backupFileName(NOW)).toBe("Mhizha backup 2026-11-26 14-30.mhizha");
    expect(backupFileName(Date.UTC(2026, 0, 1, 22, 5))).toBe(
      "Mhizha backup 2026-01-02 00-05.mhizha",
    );
  });

  it("holds every record, the logo, the signature and every setting, and they come back exactly (round trip on Node SQLite)", async () => {
    startNew(db, "2026-11-01");
    const logo = keepFile(
      "logo",
      "files/logo.png",
      Uint8Array.of(137, 80, 78, 71, 1, 2, 3),
    );
    saveBusinessDetails(
      db,
      { ...emptyBusiness(), name: "Demo Building Services", logoFileId: logo },
      "2026-11-01",
    );
    const signatureFileId = keepFile(
      "signature",
      "files/signature.svg",
      Uint8Array.of(60, 115, 118, 103, 62),
    );
    saveUser(db, {
      name: "Tendai Moyo",
      phones: [{ number: "077 123 4567", tag: "" }],
      position: "",
      signatureFileId,
    });
    keepFile("pdf", "pdfs/abc/INV-0001.pdf", new Uint8Array(3000).fill(37));
    const p = people(db, () => "2026-11-26");
    const customer = p.addCustomer({
      kind: "person",
      name: "Test Customer",
      phones: [{ number: "077 123 4567", tag: "" }],
      whatsapp: "",
      email: "",
      address: noAddress,
      taxNumber: "",
      firstSiteName: "House",
      note: "A note",
    });
    // Records from later tickets' tables: a Cancelled Invoice with its CANCELLED copy, a Write-off, a VAT notice seen.
    const d = documents(db, () => clock);
    const invoice = () => {
      const id = d.newInvoice(customer);
      d.setJob(
        id,
        p.addJob(customer, { title: "Work", siteId: p.sites(customer)[0]!.id }),
      );
      d.setLines(id, [
        {
          priceListItemId: null,
          description: "Labour",
          unit: "day",
          quantity: 1000,
          unitPrice: 4500,
        },
      ]);
      d.issue(id);
      return id;
    };
    const cancelled = invoice();
    corrections(db, () => clock).cancel(cancelled, "Wrong Customer");
    const copy = keepFile(
      "pdf",
      `pdfs/${cancelled}/cancelled/INV-0001 CANCELLED.pdf`,
      new Uint8Array(10).fill(1),
    );
    db.insert("cancelled_pdf", {
      document_id: cancelled,
      file_id: copy,
      replaced_by: "",
    });
    corrections(db, () => clock).writeOff(invoice(), "Moved away");
    db.insert("vat_notice_seen", {
      level: "reached",
      seen_on: "2026-11-26",
      total: 2000000,
    });

    const { made, bytes } = await backUp();
    // PDFs are left out: each is made again from its Document's frozen copy when it is next shared.
    expect(made).toEqual({ files: 2, missing: [] });

    const entries = await entriesOf(bytes);
    expect(entries.map((e) => e.name)).toEqual([
      "backup.json",
      "database",
      "files/files/logo.png",
      "files/files/signature.svg",
    ]);
    const info = JSON.parse(fromUtf8(entries[0]!.bytes)) as BackupInfo;
    expect(info).toMatchObject({
      app: "Mhizha",
      appVersion: "1.0.0",
      dbVersion: db.latestVersion,
      madeAt: "2026-11-26T12:30:00.000Z",
    });
    expect(entries[2]!.bytes).toEqual(Uint8Array.of(137, 80, 78, 71, 1, 2, 3));
    expect(entries[3]!.bytes).toEqual(Uint8Array.of(60, 115, 118, 103, 62));

    // The database entry opens as the same records on another phone.
    const otherDir = mkdtempSync(join(tmpdir(), "mhizha-restored-"));
    writeFileSync(join(otherDir, "mhizha.db"), entries[1]!.bytes);
    const restored = open(nodePlatform(otherDir));
    expect(everyRow(restored)).toEqual(everyRow(db));
    for (const t of [
      "customer",
      "document",
      "journal_line",
      "cancellation",
      "write_off",
      "cancelled_pdf",
      "vat_notice_seen",
    ])
      expect(everyRow(restored)[t]!.length, t).toBeGreaterThan(0);
    expect(restored.installId).toBe(db.installId);
  });

  it("keeps no copy of the records beside the database", async () => {
    const before = readdirSync(dbDir);
    await backUp();
    expect(readdirSync(dbDir)).toEqual(before);
  });

  it("does not grow with the PDFs: their file records stay in the database, their files stay out", async () => {
    const before = (await backUp()).bytes.length;
    for (let i = 1; i <= 5; i++)
      keepFile(
        "pdf",
        `pdfs/doc${i}/INV-000${i}.pdf`,
        new Uint8Array(20_000).fill(i),
      );
    const { made, bytes } = await backUp();
    expect(made).toEqual({ files: 0, missing: [] });
    expect(bytes.length).toBeLessThan(before + 20_000);
    const entries = await entriesOf(bytes);
    expect(entries.map((e) => e.name)).toEqual(["backup.json", "database"]);
    const otherDir = mkdtempSync(join(tmpdir(), "mhizha-restored-"));
    writeFileSync(join(otherDir, "mhizha.db"), entries[1]!.bytes);
    expect(
      open(nodePlatform(otherDir)).all(
        "SELECT path FROM file WHERE kind = 'pdf'",
      ),
    ).toHaveLength(5);
  });

  it("does not log a missing PDF: it is left out either way", async () => {
    saveFile(db, {
      kind: "pdf",
      path: "pdfs/gone/INV-0002.pdf",
      checksum: "x",
      size: 10,
    });
    expect((await backUp()).made).toEqual({ files: 0, missing: [] });
    expect(db.errorLog()).toEqual([]);
  });

  it("still backs up when a kept file is missing, and logs it by ID", async () => {
    const id = saveFile(db, {
      kind: "logo",
      path: "files/gone.png",
      checksum: "x",
      size: 10,
    });
    const { made, bytes } = await backUp();
    expect(made).toEqual({ files: 0, missing: [id] });
    expect((await entriesOf(bytes)).map((e) => e.name)).toEqual([
      "backup.json",
      "database",
    ]);
    expect(db.errorLog().at(-1)).toMatchObject({ place: "backup" });
    expect(db.errorLog().at(-1)!.error).toContain(id);
  });

  it("fails in plain words when the file cannot be written", async () => {
    const sink = {
      write: async () => {
        throw new Error("ENOSPC: no space left on device");
      },
    };
    await expect(
      makeBackup({
        db,
        platform,
        ...files(),
        key: key(),
        aes: nodeAes,
        random: countingBytes,
        sink,
        clock: () => clock,
      }),
    ).rejects.toThrow(BACKUP_FAILED.space);
  });
});

describe("the backup password", () => {
  it("is at least 8 characters, typed the same twice", () => {
    expect(passwordProblem("short", "short")).toBe(
      "Use at least 8 characters.",
    );
    expect(passwordProblem("long enough", "long enougj")).toBe(
      "The two passwords are not the same. Type them again.",
    );
    expect(passwordProblem("long enough", "long enough")).toBeNull();
  });
});

describe("Did you save the backup somewhere safe?", () => {
  it("has no last backup until the User says Yes", () => {
    expect(backupStatus(db)).toEqual({ lastBackup: null, saved: null });
    recordBackupAnswer(db, false, clock);
    expect(backupStatus(db)).toEqual({ lastBackup: null, saved: false });
  });

  it("Yes records the date; a later No shows Not backed up but keeps the date", () => {
    recordBackupAnswer(db, true, clock);
    expect(backupStatus(db)).toEqual({ lastBackup: "2026-11-26", saved: true });
    clock = Date.UTC(2026, 11, 2, 23); // 3 December in Harare
    recordBackupAnswer(db, false, clock);
    expect(backupStatus(db)).toEqual({
      lastBackup: "2026-11-26",
      saved: false,
    });
    recordBackupAnswer(db, true, clock);
    expect(backupStatus(db)).toEqual({ lastBackup: "2026-12-03", saved: true });
  });
});

describe("the Back up row in Settings", () => {
  it("says when the last backup was, or that there is none", () => {
    expect(backupLine({ lastBackup: null, saved: null })).toBe(
      "Not backed up yet",
    );
    expect(backupLine({ lastBackup: null, saved: false })).toBe(
      "Not backed up",
    );
    expect(backupLine({ lastBackup: "2026-11-26", saved: true })).toBe(
      "Last backup 26 November 2026",
    );
    expect(backupLine({ lastBackup: "2026-11-26", saved: false })).toBe(
      "Not backed up. Last backup 26 November 2026",
    );
  });
});
