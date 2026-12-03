// AES-256-GCM and files on Node, for tests. Never imported by the app.
import { createCipheriv, createDecipheriv } from 'node:crypto';
import type { Aes, Sink, Source } from './format';

export const nodeAes: Aes = {
  async seal(key, nonce, plain, aad) {
    const c = createCipheriv('aes-256-gcm', key, nonce);
    c.setAAD(aad);
    return new Uint8Array(Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]));
  },
  async open(key, nonce, sealed, aad) {
    const d = createDecipheriv('aes-256-gcm', key, nonce);
    d.setAAD(aad);
    d.setAuthTag(sealed.subarray(sealed.length - 16));
    return new Uint8Array(Buffer.concat([d.update(sealed.subarray(0, sealed.length - 16)), d.final()]));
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
