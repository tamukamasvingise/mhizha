// Back up on the phone: the backup password in secure storage, AES from
// expo-crypto, the Backup written to a temporary file that is shared through
// the Share menu and then deleted. App only; the Backup itself is index.ts.
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync, getRandomBytes } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import type { Db } from '../db';
import { expoPlatform } from '../db/expo';
import { backupFailure, backupFileName, backupKey, makeBackup, type Aes, type BackupKey } from '.';

export const expoAes: Aes = {
  async seal(key, nonce, plain, aad) {
    const sealed = await aesEncryptAsync(plain, await AESEncryptionKey.import(key), {
      nonce: { bytes: nonce },
      tagLength: 16,
      additionalData: aad,
    });
    return sealed.ciphertext({ includeTag: true, encoding: 'bytes' });
  },
  async open(key, nonce, sealed, aad) {
    return aesDecryptAsync(AESSealedData.fromParts(nonce, sealed, 16), await AESEncryptionKey.import(key), {
      output: 'bytes',
      additionalData: aad,
    });
  },
};

// --- The backup password: kept in the phone's secure storage, never in the database or a Backup ---

const PASSWORD_KEY = 'mhizha.backup-password';

type Stored = { password: string; salt: string; iterations: number; key: string };
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));

async function stored(): Promise<Stored | null> {
  const text = await SecureStore.getItemAsync(PASSWORD_KEY);
  return text ? (JSON.parse(text) as Stored) : null;
}

/** True once a backup password is set on this phone. */
export async function hasBackupPassword(): Promise<boolean> {
  return (await stored()) !== null;
}

/** The backup password, to show after the phone's lock. */
export async function backupPassword(): Promise<string | null> {
  return (await stored())?.password ?? null;
}

/**
 * Sets or changes the backup password. Its key is made once here (slow on
 * purpose) and kept beside it, so each Backup starts at once. A change applies
 * to new Backups only: older ones still open with the password they were made with.
 */
export async function setBackupPassword(password: string): Promise<void> {
  // Let the screen show that it is working before the slow part.
  await new Promise((r) => setTimeout(r, 50));
  const k = backupKey(password, getRandomBytes);
  const s: Stored = { password, salt: hex(k.salt), iterations: k.iterations, key: hex(k.key) };
  await SecureStore.setItemAsync(PASSWORD_KEY, JSON.stringify(s), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}

async function storedKey(): Promise<BackupKey> {
  const s = await stored();
  if (!s) throw new Error('No backup password is set');
  return { key: unhex(s.key), salt: unhex(s.salt), iterations: s.iterations };
}

// --- Back up ---

const TEMP = 'backup';

/**
 * Makes the Backup in a temporary file and opens the Share menu with it.
 * Returns when it was made. The app keeps no copy: call `deleteBackupFile`
 * once the User answers "Did you save the backup somewhere safe?" (the app
 * that saves it may still be reading the file when the Share menu closes).
 * Throws a BackupFailure (logged, plain words) and leaves no file if anything fails.
 */
export async function shareBackup(db: Db): Promise<number> {
  const madeAt = Date.now();
  const dir = new Directory(Paths.cache, TEMP);
  try {
    // Anything left by a Backup that was cut short goes first.
    deleteBackupFile(db);
    dir.create({ intermediates: true });
    const file = new File(dir, backupFileName(madeAt));
    file.create();
    const handle = file.open();
    try {
      await makeBackup({
        db,
        platform: expoPlatform(),
        readDatabaseFile: (path) => new File(`file://${path}`).bytes(),
        readFile: (path) => new File(Paths.document, path).bytes(),
        key: await storedKey(),
        aes: expoAes,
        random: getRandomBytes,
        sink: { write: (b) => handle.writeBytes(b) },
        clock: () => madeAt,
      });
    } finally {
      handle.close();
    }
    await Sharing.shareAsync(file.uri, { mimeType: 'application/octet-stream', dialogTitle: 'Save the backup' });
    return madeAt;
  } catch (e) {
    deleteBackupFile(db);
    throw backupFailure(db, e);
  }
}

/** Deletes the temporary Backup file, if there is one. */
export function deleteBackupFile(db: Db): void {
  try {
    const dir = new Directory(Paths.cache, TEMP);
    if (dir.exists) dir.delete();
  } catch (e) {
    db.logError('backup: delete the temporary file', e);
  }
}
