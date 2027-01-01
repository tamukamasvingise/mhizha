// The Backup file (spec section 11): one password-locked file holding named
// entries (the database, then every kept file). Plain TypeScript; the AES and
// the file reading and writing come in from outside (expo.ts on the phone,
// node.ts in tests).
//
// Layout, version 1:
//
//   "MHIZHA BACKUP\n"                    14 bytes, ASCII
//   header length                        4 bytes, big-endian
//   header                               JSON, UTF-8 (no secrets):
//     { format: 1, kdf: { name: "PBKDF2-SHA256", iterations, salt },
//       cipher: "AES-256-GCM", chunk, nonce, check }
//   sealed chunks                        AES-256-GCM, each `chunk` plaintext
//                                        bytes (the last 1..chunk) + 16-byte tag
//
// Chunk i's nonce is the header's 8-byte `nonce` then i (4 bytes,
// big-endian). Its additional data is everything before the chunks plus one
// byte, 1 on the last chunk and 0 on the others, so a changed header, a
// reordered or cut-off file all fail to open. `check` is the first 16 bytes of
// SHA-256(key + "mhizha backup key check"), so a wrong password is told apart
// from a damaged file. Salt, nonce and check are hex.
//
// The chunks hold, one after another, entries:
//   meta length (4 bytes, big-endian), meta JSON { name, size }, `size` bytes
// and then an end mark: meta JSON { end: true, entries: n }.
// Entries are read one at a time, so a Backup never has to fit in memory whole.
import { fromUtf8, passwordKey, sha256, utf8 } from "./kdf";

export const FORMAT = 1;
const MAGIC = utf8("MHIZHA BACKUP\n");
const TAG = 16;
const DEFAULT_CHUNK = 1024 * 1024;
const MAX_HEADER = 64 * 1024;
/** PBKDF2 rounds for new Backups. Kept in each file's header, so it can rise later. */
export const ITERATIONS = 200_000;

/** AES-256-GCM. `seal` returns the ciphertext then the 16-byte tag; `open` throws if they do not match. */
export interface Aes {
  seal(
    key: Uint8Array,
    nonce: Uint8Array,
    plain: Uint8Array,
    aad: Uint8Array,
  ): Promise<Uint8Array>;
  open(
    key: Uint8Array,
    nonce: Uint8Array,
    sealed: Uint8Array,
    aad: Uint8Array,
  ): Promise<Uint8Array>;
}
export interface Sink {
  write(bytes: Uint8Array): Promise<void>;
}
/** `read(n)` gives n bytes, or fewer only at the end of the file. */
export interface Source {
  read(n: number): Promise<Uint8Array>;
}

export type BackupEntry = { name: string; bytes: Uint8Array };
export type RandomBytes = (n: number) => Uint8Array;

/** The key a password makes, with the salt and rounds that made it. */
export type BackupKey = {
  key: Uint8Array;
  salt: Uint8Array;
  iterations: number;
};

export type BackupProblem =
  "not-a-backup" | "too-new" | "wrong-password" | "damaged";

const PROBLEMS: Record<BackupProblem, string> = {
  "not-a-backup":
    'This file is not a Mhizha backup. Pick the file whose name starts with "Mhizha backup".',
  "too-new":
    "This backup was made by a newer Mhizha. Update Mhizha first, then restore.",
  "wrong-password": "That is not the backup password. Check it and try again.",
  damaged:
    "This backup file is damaged or was not saved completely. Try another copy of it.",
};

/** A Backup file could not be read. The message is plain words for the User. */
export class BackupError extends Error {
  constructor(readonly kind: BackupProblem) {
    super(PROBLEMS[kind]);
    this.name = "BackupError";
  }
}

export type BackupHeader = {
  format: number;
  kdf: { name: "PBKDF2-SHA256"; iterations: number; salt: string };
  cipher: "AES-256-GCM";
  chunk: number;
  nonce: string;
  check: string;
};

const hex = (b: Uint8Array) =>
  Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
function unhex(s: string): Uint8Array {
  if (!/^([0-9a-f]{2})*$/.test(s)) throw new BackupError("damaged");
  return Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));
}
const u32 = (n: number) =>
  Uint8Array.of(n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
const readU32 = (b: Uint8Array, at = 0) =>
  ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const keyCheck = (key: Uint8Array) =>
  hex(sha256(concat(key, utf8("mhizha backup key check"))).subarray(0, 16));

/** Makes the key from the password with a new salt. Slow on purpose (about a second or more on a phone). */
export function backupKey(
  password: string,
  random: RandomBytes,
  iterations = ITERATIONS,
): BackupKey {
  const salt = random(16);
  return { key: passwordKey(password, salt, iterations), salt, iterations };
}

function nonceFor(prefix: Uint8Array, i: number): Uint8Array {
  return concat(prefix, u32(i));
}

export type BackupWriter = {
  /** Adds one entry. Names are unique; the reader gets them back in the same order. */
  add(name: string, bytes: Uint8Array): Promise<void>;
  /** Writes the end mark and the last chunk. Nothing may be added after. */
  finish(): Promise<void>;
};

/** Starts a Backup file: writes its header to `sink` and returns the writer for its entries. */
export async function writeBackupFile(o: {
  key: BackupKey;
  aes: Aes;
  random: RandomBytes;
  sink: Sink;
  chunkSize?: number;
}): Promise<BackupWriter> {
  const chunk = o.chunkSize ?? DEFAULT_CHUNK;
  const prefix = o.random(8);
  const header: BackupHeader = {
    format: FORMAT,
    kdf: {
      name: "PBKDF2-SHA256",
      iterations: o.key.iterations,
      salt: hex(o.key.salt),
    },
    cipher: "AES-256-GCM",
    chunk,
    nonce: hex(prefix),
    check: keyCheck(o.key.key),
  };
  const headerBytes = utf8(JSON.stringify(header));
  const lead = concat(MAGIC, u32(headerBytes.length), headerBytes);
  await o.sink.write(lead);

  let buffer = new Uint8Array(chunk);
  let filled = 0;
  let index = 0;
  let count = 0;
  let done = false;
  const names = new Set<string>();

  const flush = async (final: boolean) => {
    const aad = concat(lead, Uint8Array.of(final ? 1 : 0));
    await o.sink.write(
      await o.aes.seal(
        o.key.key,
        nonceFor(prefix, index++),
        buffer.subarray(0, filled),
        aad,
      ),
    );
    buffer = new Uint8Array(chunk);
    filled = 0;
  };
  // A full chunk is sealed only once more bytes follow, so the last chunk is never empty.
  const put = async (bytes: Uint8Array) => {
    let at = 0;
    while (at < bytes.length) {
      if (filled === chunk) await flush(false);
      const n = Math.min(chunk - filled, bytes.length - at);
      buffer.set(bytes.subarray(at, at + n), filled);
      filled += n;
      at += n;
    }
  };
  const meta = async (m: object) => {
    const b = utf8(JSON.stringify(m));
    await put(concat(u32(b.length), b));
  };

  return {
    async add(name, bytes) {
      if (done) throw new Error("The Backup file is finished");
      if (names.has(name)) throw new Error(`Backup entry ${name} added twice`);
      names.add(name);
      await meta({ name, size: bytes.length });
      await put(bytes);
      count++;
    },
    async finish() {
      if (done) return;
      done = true;
      await meta({ end: true, entries: count });
      await flush(true);
    },
  };
}

export type BackupFile = {
  header: BackupHeader;
  /** The key for this file, or BackupError 'wrong-password'. Slow, like `backupKey`. */
  unlock(password: string): Uint8Array;
  /** The entries in order. Throws BackupError 'damaged' if the file was changed or cut off. Read once. */
  entries(key: Uint8Array, aes: Aes): AsyncGenerator<BackupEntry>;
};

/** Reads a Backup file's header. Needs no password. */
export async function openBackupFile(source: Source): Promise<BackupFile> {
  const magic = await source.read(MAGIC.length);
  if (magic.length !== MAGIC.length || magic.some((b, i) => b !== MAGIC[i]))
    throw new BackupError("not-a-backup");
  const len = await source.read(4);
  if (len.length < 4) throw new BackupError("damaged");
  const size = readU32(len);
  if (size > MAX_HEADER) throw new BackupError("damaged");
  const headerBytes = await source.read(size);
  if (headerBytes.length < size) throw new BackupError("damaged");
  let header: BackupHeader;
  try {
    header = JSON.parse(fromUtf8(headerBytes)) as BackupHeader;
  } catch {
    throw new BackupError("damaged");
  }
  if (typeof header.format !== "number") throw new BackupError("damaged");
  if (header.format > FORMAT) throw new BackupError("too-new");
  if (
    header.kdf?.name !== "PBKDF2-SHA256" ||
    header.cipher !== "AES-256-GCM" ||
    !(header.chunk > 0)
  )
    throw new BackupError("damaged");
  const lead = concat(magic, len, headerBytes);

  return {
    header,
    unlock(password) {
      const key = passwordKey(
        password,
        unhex(header.kdf.salt),
        header.kdf.iterations,
      );
      if (keyCheck(key) !== header.check)
        throw new BackupError("wrong-password");
      return key;
    },
    entries: (key, aes) => readEntries(source, header, lead, key, aes),
  };
}

async function* readEntries(
  source: Source,
  header: BackupHeader,
  lead: Uint8Array,
  key: Uint8Array,
  aes: Aes,
) {
  const sealedSize = header.chunk + TAG;
  const prefix = unhex(header.nonce);
  let index = 0;
  let last = false;
  let next = await source.read(sealedSize);

  // The plaintext, one chunk at a time.
  let plain: Uint8Array = new Uint8Array(0);
  let at = 0;
  const more = async (): Promise<boolean> => {
    if (last) return false;
    const sealed = next;
    if (sealed.length <= TAG) throw new BackupError("damaged");
    next =
      sealed.length === sealedSize
        ? await source.read(sealedSize)
        : new Uint8Array(0);
    last = next.length === 0;
    try {
      plain = await aes.open(
        key,
        nonceFor(prefix, index++),
        sealed,
        concat(lead, Uint8Array.of(last ? 1 : 0)),
      );
    } catch {
      throw new BackupError("damaged");
    }
    at = 0;
    return true;
  };
  const take = async (n: number): Promise<Uint8Array> => {
    const out = new Uint8Array(n);
    let got = 0;
    while (got < n) {
      if (at === plain.length && !(await more()))
        throw new BackupError("damaged");
      const k = Math.min(n - got, plain.length - at);
      out.set(plain.subarray(at, at + k), got);
      got += k;
      at += k;
    }
    return out;
  };

  let count = 0;
  for (;;) {
    const metaBytes = await take(readU32(await take(4)));
    let meta: {
      name?: unknown;
      size?: unknown;
      end?: unknown;
      entries?: unknown;
    };
    try {
      meta = JSON.parse(fromUtf8(metaBytes)) as typeof meta;
    } catch {
      throw new BackupError("damaged");
    }
    if (meta.end === true) {
      if (meta.entries !== count || at !== plain.length || !last)
        throw new BackupError("damaged");
      return;
    }
    if (typeof meta.name !== "string" || typeof meta.size !== "number")
      throw new BackupError("damaged");
    const bytes = await take(meta.size);
    count++;
    yield { name: meta.name, bytes };
  }
}
