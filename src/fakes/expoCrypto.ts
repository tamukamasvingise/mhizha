// Screen tests: a stand-in for expo-crypto with Node's random bytes. Not used by the app.
import { randomBytes } from "node:crypto";

export const getRandomBytes = (n: number): Uint8Array =>
  new Uint8Array(randomBytes(n));
