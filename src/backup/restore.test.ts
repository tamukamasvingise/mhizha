import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  DATABASE_NAME,
  openDatabase,
  steps as appSteps,
  type Db,
  type Row,
  type Step,
} from "../db";
import { nodePlatform } from "../db/node";
import type { SqlPlatform } from "../db/sql";
import { documents } from "../documents";
import { payments } from "../payments";
import { noAddress, people, untagged } from "../people";
import {
  emptyBusiness,
  saveBusinessDetails,
  saveFile,
  startNew,
} from "../setup/store";
import { formatNumber, numbers } from "../numbers";
import { countingBytes, signedUser } from "../testing";
import { backupReminder } from "../reminders";
import { sampleFor } from "../release/samples";
import { todayAt } from "../dates";
import { backupStatus, makeBackup, type BackupInfo } from ".";
import {
  BackupError,
  backupKey,
  openBackupFile,
  writeBackupFile,
} from "./format";
import { utf8 } from "./kdf";
import { memorySink, memorySource, nodeAes, nodeStagedFiles } from "./node";
import {
  BEFORE_RESTORE,
  RESTORE_FAILED,
  STAGED_DATABASE,
  changedOnBothPhones,
  discardUnpacked,
  finishRestore,
  lastIssuedAfter,
  missingNumbers,
  thisPhone,
  unpackBackup,
  type RestoreIo,
  type Unpacked,
} from "./restore";

const MADE = Date.UTC(2026, 10, 26, 12, 30); // 26 November 2026, 14:30 in Harare
const RESTORED = Date.UTC(2026, 11, 3, 8, 0); // 3 December 2026
const PASSWORD = "a good password";
const DAY = 24 * 60 * 60 * 1000;
let clock = MADE;

/** One phone: its database folder and its document folder. */
type Phone = {
  platform: SqlPlatform;
  dbDir: string;
  docDir: string;
  stageDir: string;
};
function phone(): Phone {
  const dbDir = mkdtempSync(join(tmpdir(), "mhizha-db-"));
  return {
    dbDir,
    platform: nodePlatform(dbDir),
    docDir: mkdtempSync(join(tmpdir(), "mhizha-docs-")),
    stageDir: mkdtempSync(join(tmpdir(), "mhizha-stage-")),
  };
}

function open(p: Phone, steps: readonly Step[] = appSteps): Db {
  const opened = openDatabase({
    platform: p.platform,
    steps,
    appVersion: "1.0.0",
    random: countingBytes,
    clock: () => clock,
  });
  if (!opened.ok) throw new Error(opened.problem);
  return opened.db;
}

function io(p: Phone): RestoreIo {
  return {
    platform: p.platform,
    writeDatabaseFile: async (path, bytes) => writeFileSync(path, bytes),
    files: nodeStagedFiles(p.stageDir, p.docDir),
    aes: nodeAes,
    appVersion: "1.0.0",
    random: countingBytes,
    clock: () => clock,
  };
}

function keepFile(p: Phone, db: Db, path: string, bytes: Uint8Array): string {
  const full = join(p.docDir, path);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, bytes);
  return saveFile(db, { kind: "pdf", path, checksum: "x", size: bytes.length });
}

async function backUp(p: Phone, db: Db): Promise<Uint8Array> {
  const sink = memorySink();
  await makeBackup({
    db,
    platform: p.platform,
    readDatabaseFile: async (path) => new Uint8Array(readFileSync(path)),
    readFile: async (path) =>
      new Uint8Array(readFileSync(join(p.docDir, path))),
    key: backupKey(PASSWORD, countingBytes, 1000),
    aes: nodeAes,
    random: countingBytes,
    sink,
    clock: () => clock,
  });
  return sink.bytes();
}

async function unpack(bytes: Uint8Array, p: Phone): Promise<Unpacked> {
  const file = await openBackupFile(memorySource(bytes));
  return unpackBackup(file, file.unlock(PASSWORD), io(p));
}

function everyRow(d: Db, table: string): Row[] {
  return d.all(`SELECT * FROM "${table}" ORDER BY rowid`);
}

/** The old phone: a Business with a Customer, two Invoices, a Receipt and a PDF. */
let old: Phone;
let oldDb: Db;
beforeEach(() => {
  clock = MADE;
  old = phone();
  oldDb = open(old);
  startNew(oldDb, "2026-11-01");
  saveBusinessDetails(
    oldDb,
    { ...emptyBusiness(), name: "Demo Building Services" },
    "2026-11-01",
  );
  signedUser(oldDb);
  const p = people(oldDb, () => "2026-11-26");
  const customer = p.addCustomer({
    kind: "person",
    name: "Test Customer",
    phones: [untagged("077 123 4567")],
    whatsapp: "",
    email: "",
    address: noAddress,
    taxNumber: "",
    firstSiteName: "House",
    note: "",
  });
  const job = p.addJob(customer, {
    title: "Work",
    siteId: p.sites(customer)[0]!.id,
  });
  const d = documents(oldDb, () => clock);
  const invoices = [4500, 3000].map((cents) => {
    const id = d.newInvoice(customer);
    d.setJob(id, job);
    d.setLines(id, [
      {
        priceListItemId: null,
        description: "Labour",
        unit: "day",
        quantity: 1000,
        unitPrice: cents,
      },
    ]);
    d.issue(id);
    return id;
  });
  payments(oldDb, () => clock).record({
    customerId: customer,
    amount: 2000,
    dateReceived: "2026-11-26",
    method: "cash",
    otherDescription: "",
    parts: [{ invoiceId: invoices[0]!, amount: 2000 }],
    separate: false,
  });
  keepFile(old, oldDb, "pdfs/abc/INV-0001.pdf", new Uint8Array(500).fill(7));
});

describe("Restore: what the Backup holds, before the User taps Restore", () => {
  it("shows the Business, the backup date, counts and the last number of each type", async () => {
    const bytes = await backUp(old, oldDb);
    clock = RESTORED;
    const unpacked = await unpack(bytes, phone());
    expect(unpacked.preview).toEqual({
      business: "Demo Building Services",
      madeAt: "2026-11-26T12:30:00.000Z",
      backupDate: "2026-11-26",
      customers: 1,
      documents: 3,
      lastNumbers: [
        {
          type: "QUO",
          name: "Quotations",
          prefix: "QUO",
          last: null,
          shown: "None yet",
          firstAfter: 1,
        },
        {
          type: "INV",
          name: "Invoices",
          prefix: "INV",
          last: 2,
          shown: "INV-0002",
          firstAfter: 3,
        },
        {
          type: "REC",
          name: "Receipts",
          prefix: "REC",
          last: 1,
          shown: "REC-0001",
          firstAfter: 2,
        },
        {
          type: "REF",
          name: "Refunds",
          prefix: "REF",
          last: null,
          shown: "None yet",
          firstAfter: 1,
        },
      ],
    });
  });

  it("refuses a file that is not a Backup and a wrong password in plain words", async () => {
    await expect(openBackupFile(memorySource(utf8("hello")))).rejects.toThrow(
      "not a Mhizha backup",
    );
    const file = await openBackupFile(memorySource(await backUp(old, oldDb)));
    expect(() => file.unlock("not the password")).toThrow(
      "That is not the backup password",
    );
  });

  it("cancelling leaves nothing behind", async () => {
    const p = phone();
    const unpacked = await unpack(await backUp(old, oldDb), p);
    await discardUnpacked(unpacked, io(p));
    expect(existsSync(join(p.dbDir, STAGED_DATABASE))).toBe(false);
    expect(existsSync(join(p.stageDir, "pdfs"))).toBe(false);
  });
});

describe("Restore: the last number of each type issued after the Backup", () => {
  let preview: Unpacked["preview"];
  beforeEach(async () => {
    preview = (await unpack(await backUp(old, oldDb), phone())).preview;
  });

  it("blank means none were issued after the Backup", () => {
    expect(lastIssuedAfter(preview, {})).toEqual({ ok: true, lastIssued: {} });
    expect(lastIssuedAfter(preview, { INV: "  " })).toEqual({
      ok: true,
      lastIssued: {},
    });
  });

  it("takes the number alone, with zeros, or with its prefix", () => {
    expect(
      lastIssuedAfter(preview, { INV: "5", REC: "0003", QUO: "quo-0002" }),
    ).toEqual({ ok: true, lastIssued: { INV: 5, REC: 3, QUO: 2 } });
  });

  it("must be a whole number later than the last one in the Backup", () => {
    expect(
      lastIssuedAfter(preview, { INV: "2", REC: "abc", REF: "1.5" }),
    ).toEqual({
      ok: false,
      problems: {
        INV: "INV-0002 is in the backup already. Enter a later number, or leave it blank.",
        REC: "Enter a whole number, like REC-0002.",
        REF: "Enter a whole number, like REF-0001.",
      },
    });
  });
});

describe("Restore on a new phone (round trip on Node SQLite)", () => {
  it("brings back every record and kept picture, and numbering continues after the numbers issued since", async () => {
    const bytes = await backUp(old, oldDb);
    clock = RESTORED;
    const fresh = phone();
    const current = open(fresh);
    const unpacked = await unpack(bytes, fresh);
    const done = await finishRestore({
      unpacked,
      lastIssued: { INV: 5 },
      current,
      io: io(fresh),
    });
    if (!done.ok) throw new Error(done.message);
    const db = done.db;

    for (const t of [
      "customer",
      "document",
      "document_line",
      "journal_entry",
      "journal_line",
      "payment",
      "allocation",
      "business_details",
      "file",
      "review_period",
      "review_answer",
      "period_adjustment",
    ])
      expect(everyRow(db, t), t).toEqual(everyRow(oldDb, t));
    // The PDF is not in the Backup: its file record is, and sharing makes the file again from the frozen copy.
    expect(existsSync(join(fresh.docDir, "pdfs/abc/INV-0001.pdf"))).toBe(false);

    // INV-0003 to INV-0005 were issued after the Backup: the next is INV-0006. No other type moves on.
    expect(
      numbers(db)
        .counters()
        .map((c) => formatNumber(c.prefix, c.next)),
    ).toEqual(["QUO-0001", "INV-0006", "REC-0002", "REF-0001"]);
    expect(missingNumbers(db)).toEqual([
      {
        type: "INV",
        prefix: "INV",
        first: 3,
        last: 5,
        backupDate: "2026-11-26",
      },
    ]);
    // The Backup restored is the last backup.
    expect(backupStatus(db)).toEqual({ lastBackup: "2026-11-26", saved: true });
    // The ledger checks ran on the restored records.
    expect(done.checks.failed).toBe(false);
    expect(done.checks.results.some((r) => r.outcome === "passed")).toBe(true);
    expect(db.get("SELECT count(*) AS n FROM check_log")!.n).toBeGreaterThan(0);
    // Numbers issued after the Backup are not in it: the Backup reminder counts from the Backup restored.
    expect(backupReminder(db, () => RESTORED + 8 * DAY)).toEqual({
      due: true,
      lastBackup: "2026-11-26",
    });
    // Nothing is left over beside the records.
    expect(existsSync(join(fresh.dbDir, STAGED_DATABASE))).toBe(false);
  });

  it("a Restore alone is no change for the Backup reminder", async () => {
    const bytes = await backUp(old, oldDb);
    clock = RESTORED;
    const fresh = phone();
    const done = await finishRestore({
      unpacked: await unpack(bytes, fresh),
      lastIssued: {},
      current: open(fresh),
      io: io(fresh),
    });
    if (!done.ok) throw new Error(done.message);
    expect(backupReminder(done.db, () => RESTORED + 8 * DAY)).toEqual({
      due: false,
      lastBackup: "2026-11-26",
    });
  });

  it("upgrades an older Backup with the normal steps", async () => {
    const older = phone();
    const olderDb = open(older, appSteps.slice(0, 13));
    startNew(olderDb, "2026-11-01");
    // Written as step 13 stored it: today's code writes columns added later.
    olderDb.insert("business_details", {
      effective_from: "2026-11-01",
      name: "Older Business",
      brand_colour: "#C2410C",
      font: "Inter",
      time_zone: "Africa/Harare",
    });
    const bytes = await backUp(older, olderDb);
    const fresh = phone();
    const unpacked = await unpack(bytes, fresh);
    expect(unpacked.info.dbVersion).toBe(13);
    expect(unpacked.preview.business).toBe("Older Business");
    const done = await finishRestore({
      unpacked,
      lastIssued: {},
      current: open(fresh),
      io: io(fresh),
    });
    if (!done.ok) throw new Error(done.message);
    expect(done.db.version).toBe(done.db.latestVersion);
    expect(
      done.db
        .upgradeLog()
        .filter((e) => e.from >= 13)
        .map((e) => [e.from, e.result]),
    ).toEqual(
      Array.from({ length: done.db.latestVersion - 13 }, (_, i) => [
        13 + i,
        "done",
      ]),
    );
  });

  it("restores a Backup made by v1.0.0, which still holds its PDFs, and puts every file back", async () => {
    // Made as v1.0.0 made it: its saved sample database, its signature and a PDF, each file in whole.
    const sample = new Uint8Array(readFileSync(sampleFor("1.0.0")));
    const sink = memorySink();
    const w = await writeBackupFile({
      key: backupKey(PASSWORD, countingBytes, 1000),
      aes: nodeAes,
      random: countingBytes,
      sink,
    });
    const info: BackupInfo = {
      app: "Mhizha",
      format: 1,
      appVersion: "1.0.0",
      dbVersion: 18,
      madeAt: new Date(MADE).toISOString(),
      installId: "from-1.0.0",
    };
    await w.add("backup.json", utf8(JSON.stringify(info)));
    await w.add("database", sample);
    await w.add("files/files/signature-0251.svg", utf8("<svg/>"));
    await w.add("files/pdfs/abc/INV-0001.pdf", new Uint8Array(500).fill(7));
    await w.finish();

    clock = RESTORED;
    const fresh = phone();
    const unpacked = await unpack(sink.bytes(), fresh);
    expect(unpacked.info.dbVersion).toBe(18);
    expect(unpacked.preview.business).toBe("Sample Plumbing and Building");
    const done = await finishRestore({
      unpacked,
      lastIssued: {},
      current: open(fresh),
      io: io(fresh),
    });
    if (!done.ok) throw new Error(done.message);
    expect(done.db.version).toBe(done.db.latestVersion);
    expect(done.checks.failed).toBe(false);
    expect(
      Number(
        done.db.get(
          "SELECT count(*) AS n FROM document WHERE number IS NOT NULL",
        )!.n,
      ),
    ).toBe(6);
    expect(
      readFileSync(join(fresh.docDir, "files/signature-0251.svg"), "utf8"),
    ).toBe("<svg/>");
    expect(
      new Uint8Array(readFileSync(join(fresh.docDir, "pdfs/abc/INV-0001.pdf"))),
    ).toEqual(new Uint8Array(500).fill(7));
  });

  it('refuses a Backup from a newer Mhizha: "Update Mhizha first, then restore"', async () => {
    const newer = phone();
    const later: Step = {
      to: appSteps.length + 1,
      name: "later",
      run: (ctx) => ctx.exec("CREATE TABLE later (x INTEGER) STRICT"),
    };
    const newerDb = open(newer, [...appSteps, later]);
    const bytes = await backUp(newer, newerDb);
    const fresh = phone();
    const failure = await unpack(bytes, fresh).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(BackupError);
    expect((failure as BackupError).kind).toBe("too-new");
    expect((failure as BackupError).message).toContain(
      "Update Mhizha first, then restore.",
    );
    expect(existsSync(join(fresh.dbDir, STAGED_DATABASE))).toBe(false);
  });

  it("refuses a file whose kept files would land outside the app", async () => {
    const sink = memorySink();
    const w = await writeBackupFile({
      key: backupKey(PASSWORD, countingBytes, 1000),
      aes: nodeAes,
      random: countingBytes,
      sink,
    });
    const info: BackupInfo = {
      app: "Mhizha",
      format: 1,
      appVersion: "1.0.0",
      dbVersion: 1,
      madeAt: new Date(MADE).toISOString(),
      installId: oldDb.installId,
    };
    await w.add("backup.json", utf8(JSON.stringify(info)));
    await w.add("files/../outside.txt", utf8("x"));
    await w.finish();
    const failure = await unpack(sink.bytes(), phone()).catch(
      (e: unknown) => e,
    );
    expect((failure as BackupError).kind).toBe("damaged");
  });
});

describe("Restore from Settings: replaces everything", () => {
  it("keeps a safety copy of the records it replaces", async () => {
    const bytes = await backUp(old, oldDb);
    const used = phone();
    const current = open(used);
    startNew(current, "2026-12-01");
    saveBusinessDetails(
      current,
      { ...emptyBusiness(), name: "Records Here Now" },
      "2026-12-01",
    );
    const unpacked = await unpack(bytes, used);
    const done = await finishRestore({
      unpacked,
      lastIssued: {},
      current,
      io: io(used),
    });
    if (!done.ok) throw new Error(done.message);
    expect(done.db.get("SELECT name FROM business_details")!.name).toBe(
      "Demo Building Services",
    );

    const copy = used.platform.open(BEFORE_RESTORE);
    expect(copy.get("SELECT name FROM business_details")!.name).toBe(
      "Records Here Now",
    );
    copy.close();
    expect(existsSync(join(used.dbDir, DATABASE_NAME))).toBe(true);
  });
});

describe("Restore on a full phone", () => {
  it("a copy that fails for want of space leaves the records here as they were", async () => {
    const bytes = await backUp(old, oldDb);
    const used = phone();
    const current = open(used);
    startNew(current, "2026-12-01");
    saveBusinessDetails(
      current,
      { ...emptyBusiness(), name: "Records Here Now" },
      "2026-12-01",
    );
    const unpacked = await unpack(bytes, used);
    // The safety copy fits; after that the phone is full and no new file can be written.
    let copies = 0;
    const fullAfterOneCopy = (sql: string) => {
      if (sql.startsWith("VACUUM INTO") && ++copies > 1)
        throw new Error("database or disk is full");
    };
    const full: SqlPlatform = {
      ...used.platform,
      open(name) {
        const conn = used.platform.open(name);
        return {
          ...conn,
          exec: (sql) => (fullAfterOneCopy(sql), conn.exec(sql)),
          run: (sql, params) => (fullAfterOneCopy(sql), conn.run(sql, params)),
        };
      },
    };
    // The staged records were opened on the real platform: their copy fails the same way.
    const stagedRun = unpacked.db.run;
    unpacked.db.run = (sql, params) => (
      fullAfterOneCopy(sql),
      stagedRun(sql, params)
    );
    const currentRun = current.run;
    current.run = (sql, params) => (
      fullAfterOneCopy(sql),
      currentRun(sql, params)
    );

    const done = await finishRestore({
      unpacked,
      lastIssued: {},
      current,
      io: { ...io(used), platform: full },
    });
    expect(done.ok).toBe(false);
    if (done.ok) return;
    expect(done.message).toBe(RESTORE_FAILED);
    // The records here are still here, whichever way the app opens them next.
    expect(done.db?.get("SELECT name FROM business_details")?.name).toBe(
      "Records Here Now",
    );
    done.db?.close();
    expect(open(used).get("SELECT name FROM business_details")?.name).toBe(
      "Records Here Now",
    );
  });
});

describe("Restore: the phone the records came from", () => {
  it("records the phone the Backup was made on, and this phone stays itself", async () => {
    const bytes = await backUp(old, oldDb);
    const other = phone();
    const current = open(other);
    const here = thisPhone(current);
    clock = RESTORED;
    const done = await finishRestore({
      unpacked: await unpack(bytes, other),
      lastIssued: {},
      current,
      io: io(other),
    });
    if (!done.ok) throw new Error(done.message);
    expect(thisPhone(done.db)).toBe(here);
    expect(here).not.toBe(thisPhone(oldDb));
    expect(done.db.get("SELECT from_phone FROM restore")!.from_phone).toBe(
      thisPhone(oldDb),
    );
  });

  describe("two phones with the same records", () => {
    let other: Phone;
    let otherDb: Db;
    beforeEach(async () => {
      // The other phone restores the old phone's Backup; both carry on working.
      const bytes = await backUp(old, oldDb);
      other = phone();
      clock = RESTORED;
      const done = await finishRestore({
        unpacked: await unpack(bytes, other),
        lastIssued: {},
        current: open(other),
        io: io(other),
      });
      if (!done.ok) throw new Error(done.message);
      otherDb = done.db;
    });
    const change = (db: Db, name: string) => {
      clock += DAY;
      saveBusinessDetails(db, { ...emptyBusiness(), name }, todayAt(clock));
    };

    it("warns when both have changed since, either way round", async () => {
      change(oldDb, "Changed on the old phone");
      change(otherDb, "Changed on the other phone");
      // The other phone opens a newer Backup from the old phone.
      expect(
        changedOnBothPhones(
          otherDb,
          await unpack(await backUp(old, oldDb), phone()),
        ),
      ).toEqual({ since: "2026-12-03" });
      // The old phone opens a Backup from the other phone.
      expect(
        changedOnBothPhones(
          oldDb,
          await unpack(await backUp(other, otherDb), phone()),
        ),
      ).toEqual({ since: "2026-11-26" });
    });

    it("does not warn when only one has changed", async () => {
      change(oldDb, "Changed on the old phone");
      expect(
        changedOnBothPhones(
          otherDb,
          await unpack(await backUp(old, oldDb), phone()),
        ),
      ).toBeNull();
      expect(
        changedOnBothPhones(
          oldDb,
          await unpack(await backUp(other, otherDb), phone()),
        ),
      ).toBeNull();
    });

    it("does not warn for a Backup from this phone, or for other records", async () => {
      change(oldDb, "Changed on the old phone");
      change(otherDb, "Changed on the other phone");
      expect(
        changedOnBothPhones(
          oldDb,
          await unpack(await backUp(old, oldDb), phone()),
        ),
      ).toBeNull();
      const elsewhere = phone();
      const elsewhereDb = open(elsewhere);
      startNew(elsewhereDb, "2026-12-01");
      change(elsewhereDb, "Other records");
      expect(
        changedOnBothPhones(
          oldDb,
          await unpack(await backUp(elsewhere, elsewhereDb), phone()),
        ),
      ).toBeNull();
    });

    it("a Restore after the warning starts the count again", async () => {
      change(oldDb, "Changed on the old phone");
      change(otherDb, "Changed on the other phone");
      const done = await finishRestore({
        unpacked: await unpack(await backUp(old, oldDb), other),
        lastIssued: {},
        current: otherDb,
        io: io(other),
      });
      if (!done.ok) throw new Error(done.message);
      expect(
        changedOnBothPhones(
          done.db,
          await unpack(await backUp(old, oldDb), phone()),
        ),
      ).toBeNull();
    });
  });
});
