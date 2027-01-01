import { createHash, pbkdf2Sync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { passwordKey, sha256, utf8 } from "./kdf";

const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");

describe("the backup password key", () => {
  it("hashes like SHA-256 (the FIPS 180-2 examples, and lengths around a block)", () => {
    expect(hex(sha256(utf8("abc")))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    expect(hex(sha256(utf8("")))).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
    for (const n of [55, 56, 63, 64, 65, 119, 120, 1000]) {
      const data = new Uint8Array(n).map((_, i) => (i * 7) % 256);
      expect(hex(sha256(data))).toBe(
        createHash("sha256").update(data).digest("hex"),
      );
    }
  });

  it("derives the same 32-byte key as PBKDF2-HMAC-SHA256", () => {
    const salt = new Uint8Array(16).map((_, i) => i + 1);
    for (const password of [
      "correct horse",
      "ñandú café 💡",
      "x".repeat(100),
    ]) {
      expect(hex(passwordKey(password, salt, 1000))).toBe(
        hex(pbkdf2Sync(password, salt, 1000, 32, "sha256")),
      );
    }
  });

  it("encodes text as UTF-8", () => {
    expect(hex(utf8("ñ💡"))).toBe(Buffer.from("ñ💡", "utf8").toString("hex"));
  });
});
