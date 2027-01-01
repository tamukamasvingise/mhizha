// A Backup holds no PDF files (ticket 10): after a Restore on a new phone,
// sharing a Document makes its PDF again from the frozen copy.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, type Db } from "../db";
import { nodePlatform } from "../db/node";
import type { SqlPlatform } from "../db/sql";
import { documents } from "../documents";
import { documentPdf, shareDocumentPdf } from "../documents/screens/pdfFiles";
import { disk, File, Paths, shared, wipePhone } from "../fakes/expoFiles";
import { noAddress, people } from "../people";
import {
  emptyBusiness,
  fileRecord,
  saveBusinessDetails,
  saveFile,
  startNew,
} from "../setup/store";
import { countingBytes, signedUser } from "../testing";
import { makeBackup } from ".";
import { backupKey, openBackupFile } from "./format";
import { memorySink, memorySource, nodeAes } from "./node";
import { finishRestore, unpackBackup, type StagedFiles } from "./restore";

vi.mock("expo-file-system", () => import("../fakes/expoFiles"));
vi.mock("expo-print", () => import("../fakes/expoFiles"));
vi.mock("expo-sharing", () => import("../fakes/expoFiles"));

const now = Date.UTC(2026, 10, 27, 12, 0, 0);
const PASSWORD = "a good password";

function open(platform: SqlPlatform): Db {
  const opened = openDatabase({
    platform,
    appVersion: "1.0.0",
    random: countingBytes,
    clock: () => now,
  });
  if (!opened.ok) throw new Error(opened.problem);
  return opened.db;
}

/** Kept files staged in memory, then written to the fake phone's document folder. */
function fakePhoneFiles(): StagedFiles {
  const staged = new Map<string, string>();
  return {
    async clear() {
      staged.clear();
    },
    async put(path, bytes) {
      staged.set(path, Buffer.from(bytes).toString());
    },
    async commit() {
      for (const [path, text] of staged) {
        const f = new File(Paths.document, path);
        if (!f.exists) f.write(text);
      }
      staged.clear();
    },
  };
}

let platform: SqlPlatform;
let db: Db;
let invoice: string;
let signaturePath: string;

beforeEach(() => {
  wipePhone();
  platform = nodePlatform(mkdtempSync(join(tmpdir(), "mhizha-db-")));
  db = open(platform);
  startNew(db, "2026-11-27");
  new File(Paths.document, "files/logo.png").write("the logo");
  const logoFileId = saveFile(db, {
    kind: "logo",
    path: "files/logo.png",
    checksum: "ab12",
    size: 8,
  });
  saveBusinessDetails(
    db,
    { ...emptyBusiness(), name: "Demo Building Services", logoFileId },
    "2026-11-27",
  );
  const sig = signedUser(db, { name: "Farai Chikore" });
  signaturePath = fileRecord(db, sig)!.path;
  new File(Paths.document, signaturePath).write("<svg/>");
  const p = people(db, () => "2026-11-27");
  const tendai = p.addCustomer({
    kind: "person",
    name: "Tendai Moyo",
    phones: [{ number: "077 123 4567", tag: "" }],
    whatsapp: "",
    email: "",
    address: noAddress,
    taxNumber: "",
    firstSiteName: "Home",
    note: "",
  });
  const d = documents(db, () => now);
  invoice = d.newInvoice(tendai);
  d.setJob(
    invoice,
    p.addJob(tendai, {
      title: "Kitchen rewiring",
      siteId: p.sites(tendai)[0]!.id,
    }),
  );
  d.setLines(invoice, [
    {
      priceListItemId: null,
      description: "Labour",
      unit: "day",
      quantity: 2_000,
      unitPrice: 4_500,
    },
  ]);
  d.issue(invoice);
});

describe("after a Restore from a Backup with no PDFs", () => {
  it("sharing a Document makes its PDF again, the same as it was", async () => {
    const fileId = await documentPdf(
      db,
      documents(db, () => now),
      invoice,
    );
    const pdf = new File(
      Paths.document,
      fileRecord(db, fileId)!.path,
    ).textSync();

    const sink = memorySink();
    await makeBackup({
      db,
      platform,
      readDatabaseFile: async (path) => new Uint8Array(readFileSync(path)),
      readFile: async (path) =>
        new Uint8Array(Buffer.from(new File(Paths.document, path).textSync())),
      key: backupKey(PASSWORD, countingBytes, 1000),
      aes: nodeAes,
      random: countingBytes,
      sink,
      clock: () => now,
    });

    // A new phone: nothing on it but what the Restore brings.
    wipePhone();
    const freshPlatform = nodePlatform(
      mkdtempSync(join(tmpdir(), "mhizha-db-")),
    );
    const io = {
      platform: freshPlatform,
      writeDatabaseFile: async (path: string, bytes: Uint8Array) =>
        writeFileSync(path, bytes),
      files: fakePhoneFiles(),
      aes: nodeAes,
      appVersion: "1.0.0",
      random: countingBytes,
      clock: () => now,
    };
    const file = await openBackupFile(memorySource(sink.bytes()));
    const unpacked = await unpackBackup(file, file.unlock(PASSWORD), io);
    const done = await finishRestore({
      unpacked,
      lastIssued: {},
      current: open(freshPlatform),
      io,
    });
    if (!done.ok) throw new Error(done.message);
    const restored = done.db;

    // The logo and signature came back; the PDF did not.
    expect([...disk.files.keys()].sort()).toEqual(
      [
        "file:///document/files/logo.png",
        `file:///document/${signaturePath}`,
      ].sort(),
    );

    await shareDocumentPdf(
      restored,
      documents(restored, () => now),
      invoice,
    );
    expect(shared).toHaveLength(1);
    expect(shared[0]!.text).toBe(pdf);
    expect(
      new File(Paths.document, fileRecord(restored, fileId)!.path).textSync(),
    ).toBe(pdf);
  });
});
