// Restore on the phone: picking the Backup file, reading it in pieces, and
// the staging place for its kept files. App only; the Restore itself is
// restore.ts.
import { getRandomBytes } from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import { expoPlatform } from "../db/expo";
import { appVersion } from "../db/appDatabase";
import { expoAes } from "./expo";
import type { BackupFile } from "./format";
import { openBackupFile } from "./format";
import type { RestoreIo, StagedFiles } from "./restore";

/** Lets the User pick the Backup file (Drive, WhatsApp, Downloads). Null if they cancel. */
export async function pickBackupFile(): Promise<File | null> {
  const picked = await File.pickFileAsync({ mimeTypes: "*/*" });
  return picked.canceled ? null : picked.result;
}

/** Opens a picked Backup file's header; `close` once the Restore is finished or stopped. */
export async function openPickedBackup(
  file: File,
): Promise<{ backup: BackupFile; close(): void }> {
  const handle = file.open();
  try {
    const backup = await openBackupFile({ read: (n) => handle.readBytes(n) });
    return { backup, close: () => handle.close() };
  } catch (e) {
    handle.close();
    throw e;
  }
}

const STAGING = "restore-staging";

function stagingDir(): Directory {
  return new Directory(Paths.document, STAGING);
}

/** Every file under `dir`, with its path relative to `dir`. */
function walk(dir: Directory, prefix = ""): { file: File; path: string }[] {
  return dir
    .list()
    .flatMap((item) =>
      item instanceof Directory
        ? walk(item, `${prefix}${item.name}/`)
        : [{ file: item, path: `${prefix}${item.name}` }],
    );
}

const stagedFiles: StagedFiles = {
  async clear() {
    const dir = stagingDir();
    if (dir.exists) dir.delete();
  },
  async put(path, bytes) {
    const file = new File(stagingDir(), path);
    file.parentDirectory.create({ intermediates: true, idempotent: true });
    file.create({ overwrite: true });
    await file.write(bytes);
  },
  async commit() {
    const dir = stagingDir();
    if (!dir.exists) return;
    for (const { file, path } of walk(dir)) {
      const target = new File(Paths.document, path);
      if (target.exists) continue; // Kept files are never overwritten.
      target.parentDirectory.create({ intermediates: true, idempotent: true });
      await file.move(target);
    }
    dir.delete();
  },
};

export function restoreIo(): RestoreIo {
  return {
    platform: expoPlatform(),
    async writeDatabaseFile(path, bytes) {
      const file = new File(`file://${path}`);
      file.create({ overwrite: true });
      await file.write(bytes);
    },
    files: stagedFiles,
    aes: expoAes,
    appVersion,
    random: getRandomBytes,
    clock: Date.now,
  };
}
