// Turning the backup password into an AES-256 key: PBKDF2-HMAC-SHA256, in
// plain TypeScript because the phone's crypto module has AES but no PBKDF2.
// Checked against Node's own crypto in kdf.test.ts.

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const IV = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
  0x1f83d9ab, 0x5be0cd19,
];

const w = new Uint32Array(64);

/** One SHA-256 compression of the 16 words at `words[at..]` into `h`. */
function compress(h: Uint32Array, words: Uint32Array | number[], at: number) {
  for (let i = 0; i < 16; i++) w[i] = words[at + i]!;
  for (let i = 16; i < 64; i++) {
    const a = w[i - 15]!;
    const b = w[i - 2]!;
    const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
    const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
    w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) | 0;
  }
  let a = h[0]!,
    b = h[1]!,
    c = h[2]!,
    d = h[3]!,
    e = h[4]!,
    f = h[5]!,
    g = h[6]!,
    k = h[7]!;
  for (let i = 0; i < 64; i++) {
    const S1 =
      ((e >>> 6) | (e << 26)) ^
      ((e >>> 11) | (e << 21)) ^
      ((e >>> 25) | (e << 7));
    const t1 = (k + S1 + ((e & f) ^ (~e & g)) + K[i]! + w[i]!) | 0;
    const S0 =
      ((a >>> 2) | (a << 30)) ^
      ((a >>> 13) | (a << 19)) ^
      ((a >>> 22) | (a << 10));
    const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    k = g;
    g = f;
    f = e;
    e = (d + t1) | 0;
    d = c;
    c = b;
    b = a;
    a = (t1 + t2) | 0;
  }
  h[0] = (h[0]! + a) | 0;
  h[1] = (h[1]! + b) | 0;
  h[2] = (h[2]! + c) | 0;
  h[3] = (h[3]! + d) | 0;
  h[4] = (h[4]! + e) | 0;
  h[5] = (h[5]! + f) | 0;
  h[6] = (h[6]! + g) | 0;
  h[7] = (h[7]! + k) | 0;
}

/** The padded message as big-endian words, `prefix` bytes of already-hashed length counted in. */
function padded(data: Uint8Array, prefix = 0): Uint32Array {
  const blocks = Math.ceil((data.length + 9) / 64);
  const words = new Uint32Array(blocks * 16);
  for (let i = 0; i < data.length; i++)
    words[i >> 2]! |= data[i]! << (24 - (i % 4) * 8);
  words[data.length >> 2]! |= 0x80 << (24 - (data.length % 4) * 8);
  const bits = (data.length + prefix) * 8;
  words[words.length - 2] = Math.floor(bits / 0x100000000);
  words[words.length - 1] = bits >>> 0;
  return words;
}

function bytesOf(h: Uint32Array): Uint8Array {
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++)
    out[i] = (h[i >> 2]! >>> (24 - (i % 4) * 8)) & 0xff;
  return out;
}

export function sha256(data: Uint8Array): Uint8Array {
  const h = new Uint32Array(IV);
  const words = padded(data);
  for (let at = 0; at < words.length; at += 16) compress(h, words, at);
  return bytesOf(h);
}

/** Text as UTF-8 bytes (Hermes may lack TextEncoder). */
export function utf8(text: string): Uint8Array {
  const out: number[] = [];
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000)
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else
      out.push(
        0xf0 | (c >> 18),
        0x80 | ((c >> 12) & 63),
        0x80 | ((c >> 6) & 63),
        0x80 | (c & 63),
      );
  }
  return Uint8Array.from(out);
}

/** UTF-8 bytes as text. */
export function fromUtf8(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i]!;
    let c: number;
    if (b < 0x80) {
      c = b;
      i += 1;
    } else if (b < 0xe0) {
      c = ((b & 31) << 6) | (bytes[i + 1]! & 63);
      i += 2;
    } else if (b < 0xf0) {
      c = ((b & 15) << 12) | ((bytes[i + 1]! & 63) << 6) | (bytes[i + 2]! & 63);
      i += 3;
    } else {
      c =
        ((b & 7) << 18) |
        ((bytes[i + 1]! & 63) << 12) |
        ((bytes[i + 2]! & 63) << 6) |
        (bytes[i + 3]! & 63);
      i += 4;
    }
    s += String.fromCodePoint(c);
  }
  return s;
}

/** The HMAC key's inner and outer states, hashed once so each HMAC costs two compressions. */
function hmacStates(key: Uint8Array): {
  inner: Uint32Array;
  outer: Uint32Array;
} {
  const k = new Uint8Array(64);
  k.set(key.length > 64 ? sha256(key) : key);
  const state = (pad: number) => {
    const block = new Uint32Array(16);
    for (let i = 0; i < 64; i++)
      block[i >> 2]! |= (k[i]! ^ pad) << (24 - (i % 4) * 8);
    const h = new Uint32Array(IV);
    compress(h, block, 0);
    return h;
  };
  return { inner: state(0x36), outer: state(0x5c) };
}

/**
 * PBKDF2-HMAC-SHA256 for one 32-byte block: the backup key from the password.
 * The inner loop works on words, two compressions per iteration.
 */
export function passwordKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Uint8Array {
  const { inner, outer } = hmacStates(utf8(password));
  const hmacTail = (state: Uint32Array, message: Uint8Array) => {
    const h = new Uint32Array(state);
    const words = padded(message, 64);
    for (let at = 0; at < words.length; at += 16) compress(h, words, at);
    return h;
  };
  const first = new Uint8Array(salt.length + 4);
  first.set(salt);
  first[salt.length + 3] = 1;
  const u = bytesOf(hmacTail(outer, bytesOf(hmacTail(inner, first))));
  // Later rounds hash exactly 32 bytes: one fixed block, padding and length set once.
  const block = new Uint32Array(16);
  block[8] = 0x80000000;
  block[15] = (64 + 32) * 8;
  const t = new Uint32Array(8);
  for (let i = 0; i < 8; i++)
    t[i] =
      (u[i * 4]! << 24) |
      (u[i * 4 + 1]! << 16) |
      (u[i * 4 + 2]! << 8) |
      u[i * 4 + 3]!;
  const cur = new Uint32Array(t);
  const h = new Uint32Array(8);
  for (let n = 1; n < iterations; n++) {
    for (const state of [inner, outer]) {
      for (let i = 0; i < 8; i++) block[i] = cur[i]!;
      h.set(state);
      compress(h, block, 0);
      cur.set(h);
    }
    for (let i = 0; i < 8; i++) t[i]! ^= cur[i]!;
  }
  return bytesOf(t);
}
