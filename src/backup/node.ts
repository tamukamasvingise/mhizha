// AES-256-GCM and files on Node, for tests. Never imported by the app.
import { createCipheriv, createDecipheriv } from "node:crypto";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import type { Aes, Sink, Source } from "./format";
import type { BackupFolder } from "./copies";
import type { StagedFiles } from "./restore";

export const nodeAes: Aes = {
  async seal(key, nonce, plain, aad) {
    const c = createCipheriv("aes-256-gcm", key, nonce);
    c.setAAD(aad);
    return new Uint8Array(
      Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]),
    );
  },
  async open(key, nonce, sealed, aad) {
    const d = createDecipheriv("aes-256-gcm", key, nonce);
    d.setAAD(aad);
    d.setAuthTag(sealed.subarray(sealed.length - 16));
    return new Uint8Array(
      Buffer.concat([
        d.update(sealed.subarray(0, sealed.length - 16)),
        d.final(),
      ]),
    );
  },
};

/** A sink that keeps everything written, in memory. */
export function memorySink(): Sink & { bytes(): Uint8Array } {
  const parts: Uint8Array[] = [];
  return {
    async write(b) {
      parts.push(b.slice());
    },
    bytes: () => new Uint8Array(Buffer.concat(parts)),
  };
}

/** A source over bytes in memory. */
export function memorySource(bytes: Uint8Array): Source {
  let at = 0;
  return {
    async read(n) {
      const out = bytes.slice(at, at + n);
      at += out.length;
      return out;
    },
  };
}

/** Kept files staged in `stageDir`, moved under `docDir` on commit; a file already there is kept. */
export function nodeStagedFiles(stageDir: string, docDir: string): StagedFiles {
  return {
    async clear() {
      for (const name of readdirSync(stageDir))
        rmSync(join(stageDir, name), { recursive: true, force: true });
    },
    async put(path, bytes) {
      mkdirSync(dirname(join(stageDir, path)), { recursive: true });
      writeFileSync(join(stageDir, path), bytes);
    },
    async commit() {
      cpSync(stageDir, docDir, {
        recursive: true,
        force: false,
        errorOnExist: false,
      });
      await this.clear();
    },
  };
}

/** The folder for copies of backups, as a folder on disk. */
export function nodeFolder(dir: string): BackupFolder {
  return {
    exists: () => existsSync(dir),
    list: () => readdirSync(dir),
    async write(name, fill) {
      const path = join(dir, name);
      writeFileSync(path, new Uint8Array());
      await fill({ write: async (b) => appendFileSync(path, b) });
    },
    remove: (name) => rmSync(join(dir, name), { force: true }),
  };
}
