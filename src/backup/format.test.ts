import { describe, expect, it } from "vitest";
import { countingBytes } from "../testing";
import {
  BackupError,
  backupKey,
  openBackupFile,
  writeBackupFile,
  type BackupEntry,
} from "./format";
import { utf8 } from "./kdf";
import { memorySink, memorySource, nodeAes } from "./node";

const ITER = 1000;

async function seal(
  entries: BackupEntry[],
  password = "long enough",
  chunkSize?: number,
): Promise<Uint8Array> {
  const sink = memorySink();
  const w = await writeBackupFile({
    key: backupKey(password, countingBytes, ITER),
    aes: nodeAes,
    random: countingBytes,
    sink,
    chunkSize,
  });
  for (const e of entries) await w.add(e.name, e.bytes);
  await w.finish();
  return sink.bytes();
}

async function readAll(
  bytes: Uint8Array,
  password = "long enough",
): Promise<BackupEntry[]> {
  const file = await openBackupFile(memorySource(bytes));
  const key = file.unlock(password);
  const out: BackupEntry[] = [];
  for await (const e of file.entries(key, nodeAes)) out.push(e);
  return out;
}

const bytes = (n: number, seed = 1) =>
  new Uint8Array(n).map((_, i) => (i * seed + 3) % 251);

async function failure(job: Promise<unknown>): Promise<string> {
  try {
    await job;
  } catch (e) {
    if (e instanceof BackupError) return e.kind;
    throw e;
  }
  throw new Error("did not fail");
}

describe("the Backup file", () => {
  it("gives back every entry, in order, byte for byte", async () => {
    const entries = [
      { name: "backup.json", bytes: utf8('{"a":1}') },
      { name: "database", bytes: bytes(5000, 7) },
      { name: "files/pdfs/x/INV-0001.pdf", bytes: bytes(0) },
      { name: "files/logo.png", bytes: bytes(300, 3) },
    ];
    for (const chunkSize of [16, 64, 4999, 5000, 5001, undefined]) {
      expect(
        await readAll(await seal(entries, "long enough", chunkSize)),
      ).toEqual(entries);
    }
  });

  it("holds nothing readable without the password", async () => {
    const secret = utf8("Customer Tendai Moyo owes 1234.56");
    const file = await seal([{ name: "database", bytes: secret }]);
    expect(Buffer.from(file).includes(Buffer.from(secret))).toBe(false);
    expect(Buffer.from(file).includes(Buffer.from("database"))).toBe(false);
  });

  it("tells a wrong password apart from a damaged or foreign file", async () => {
    const file = await seal([{ name: "database", bytes: bytes(100) }]);
    expect(await failure(readAll(file, "not the password"))).toBe(
      "wrong-password",
    );
    expect(await failure(readAll(utf8("%PDF-1.7 a pdf, not a backup")))).toBe(
      "not-a-backup",
    );

    const flipped = file.slice();
    flipped[flipped.length - 20]! ^= 1;
    expect(await failure(readAll(flipped))).toBe("damaged");
    expect(await failure(readAll(file.slice(0, file.length - 1)))).toBe(
      "damaged",
    );
  });

  it("notices a cut-off file even when it ends on a chunk boundary", async () => {
    const file = await seal(
      [{ name: "database", bytes: bytes(200) }],
      "long enough",
      32,
    );
    const header = file.length - Math.ceil(200 / 32 + 2) * (32 + 16); // more than enough chunks to cut
    for (let cut = 1; cut < 6; cut++) {
      const short = file.slice(0, file.length - cut * (32 + 16));
      if (short.length <= header) break;
      expect(await failure(readAll(short))).toBe("damaged");
    }
  });

  it("refuses a file made by a newer Backup format", async () => {
    const file = await seal([{ name: "database", bytes: bytes(10) }]);
    const text = Buffer.from(file)
      .toString("latin1")
      .replace('"format":1', '"format":9');
    expect(
      await failure(readAll(new Uint8Array(Buffer.from(text, "latin1")))),
    ).toBe("too-new");
  });
});
