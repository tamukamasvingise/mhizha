// Helpers for tests over real records on Node's SQLite. Not used by the app.
import { openDatabase, type Db } from "./db";
import { nodePlatform } from "./db/node";
import { saveFile } from "./setup/store";
import { saveUser, theUser } from "./setup/user";

let n = 0;
/** Different bytes on every call, as a real random source gives. */
export function countingBytes(k: number): Uint8Array {
  let c = ++n;
  const b = new Uint8Array(k);
  for (let i = k - 1; i >= 0; i--) {
    b[i] = c % 256;
    c = Math.floor(c / 256);
  }
  return b;
}

/** New records at the latest version, with a clock the test can move. */
export function freshDb(clock: () => number = Date.now): Db {
  const opened = openDatabase({
    platform: nodePlatform(),
    appVersion: "1.0.0",
    random: countingBytes,
    clock,
  });
  if (!opened.ok) throw new Error(`open failed: ${opened.problem}`);
  return opened.db;
}

/** The User, with a drawn signature kept as a file, as after the first Issue. Returns the signature's file id. */
export function signedUser(
  db: Db,
  user: { name?: string; position?: string } = {},
): string {
  const sig = saveFile(db, {
    kind: "signature",
    path: `files/signature-${countingBytes(2).join("")}.svg`,
    checksum: "ab12",
    size: 512,
  });
  const now = theUser(db);
  if (now) saveUser(db, { ...now, ...user, signatureFileId: sig });
  else
    saveUser(db, {
      name: user.name ?? "Tendai Moyo",
      phones: [{ number: "077 123 4567", tag: "" }],
      position: user.position ?? "",
      signatureFileId: sig,
    });
  return sig;
}
