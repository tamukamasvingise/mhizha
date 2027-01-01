// The release key never enters the repo (spec section 2): no file in git is a
// keystore, by name or by its first bytes.
import { execFileSync } from "node:child_process";
import { closeSync, openSync, readSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");
const tracked = execFileSync("git", ["ls-files", "-z"], {
  cwd: ROOT,
  encoding: "utf8",
})
  .split("\0")
  .filter(Boolean);

function firstBytes(file: string): Buffer {
  const fd = openSync(file, "r");
  try {
    const b = Buffer.alloc(4);
    readSync(fd, b, 0, 4, 0);
    return b;
  } finally {
    closeSync(fd);
  }
}

const JKS = Buffer.from([0xfe, 0xed, 0xfe, 0xed]);
const PKCS12 = Buffer.from([0x30, 0x82]); // DER, as a PKCS#12 keystore starts

describe("signing keys in the repo", () => {
  it("no tracked file is named like a keystore or key", () => {
    expect(
      tracked.filter((f) => /\.(jks|keystore|p12|pfx|pem|key|p8)$/i.test(f)),
    ).toEqual([]);
  });

  it("no tracked file starts like a Java or PKCS#12 keystore", () => {
    const found = tracked.filter((f) => {
      const path = join(ROOT, f);
      let isFile = false;
      try {
        isFile = statSync(path).isFile();
      } catch {
        return false; // deleted in the working tree
      }
      if (!isFile) return false;
      const b = firstBytes(path);
      return b.equals(JKS) || b.subarray(0, 2).equals(PKCS12);
    });
    expect(found).toEqual([]);
  });

  it("git ignores keystores anywhere", () => {
    const ignored = execFileSync(
      "git",
      [
        "check-ignore",
        "--no-index",
        "release.jks",
        "android/app/mhizha.keystore",
        "keys/upload.p12",
      ],
      { cwd: ROOT, encoding: "utf8" },
    );
    expect(ignored.trim().split(/\r?\n/)).toHaveLength(3);
  });
});
