// Draws the chevron into RGBA pixels and reads and writes them as PNG files,
// for scripts/icons.mjs and its test. Node only (node:zlib): the app never
// imports this file, and it imports nothing of the app's, so Node loads it
// as it is. No image library: the chevron is one thick rounded line, so each
// pixel's cover is its distance from that line.
import { deflateSync, inflateSync } from "node:zlib";

export type Image = { width: number; height: number; rgba: Uint8Array };
export type Line = {
  points: readonly (readonly [number, number])[];
  width: number;
};

const rgb = (colour: string) =>
  [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)) as [
    number,
    number,
    number,
  ];

function toSegment(
  px: number,
  py: number,
  [ax, ay]: readonly number[],
  [bx, by]: readonly number[],
): number {
  const dx = bx! - ax!;
  const dy = by! - ay!;
  const t = Math.max(
    0,
    Math.min(1, ((px - ax!) * dx + (py - ay!) * dy) / (dx * dx + dy * dy)),
  );
  return Math.hypot(px - ax! - t * dx, py - ay! - t * dy);
}

/**
 * A rounded line on the 108-unit icon grid (CHEVRON in mark.ts), drawn `px`
 * pixels square: `ink` on a flat `plate`, or on clear when there is no plate.
 */
export function drawLine(
  line: Line,
  { px, ink, plate }: { px: number; ink: string; plate?: string },
): Image {
  const scale = px / 108;
  const half = (line.width / 2) * scale;
  const pts = line.points.map(([x, y]) => [x * scale, y * scale] as const);
  const [ir, ig, ib] = rgb(ink);
  const [pr, pg, pb] = plate ? rgb(plate) : [0, 0, 0];
  const rgba = new Uint8Array(px * px * 4);
  for (let y = 0; y < px; y++) {
    for (let x = 0; x < px; x++) {
      let d = Infinity;
      for (let s = 1; s < pts.length; s++)
        d = Math.min(d, toSegment(x + 0.5, y + 0.5, pts[s - 1]!, pts[s]!));
      const cover = Math.max(0, Math.min(1, half - d + 0.5));
      const i = (y * px + x) * 4;
      if (plate) {
        rgba[i] = Math.round(pr + (ir - pr) * cover);
        rgba[i + 1] = Math.round(pg + (ig - pg) * cover);
        rgba[i + 2] = Math.round(pb + (ib - pb) * cover);
        rgba[i + 3] = 255;
      } else {
        rgba.set([ir, ig, ib, Math.round(cover * 255)], i);
      }
    }
  }
  return { width: px, height: px, rgba };
}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (const byte of b) c = CRC[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** An 8-bit RGBA PNG, the same bytes every time for the same pixels. */
export function writePng({ width, height, rgba }: Image): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++)
    raw.set(
      rgba.subarray(y * width * 4, (y + 1) * width * 4),
      y * (width * 4 + 1) + 1,
    );
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Reads a PNG written by writePng (8-bit RGBA, no line filters). */
export function readPng(file: Buffer): Image {
  if (!file.subarray(0, 8).equals(SIGNATURE))
    throw new Error("Not a PNG file.");
  let at = 8;
  let width = 0;
  let height = 0;
  const idat: Buffer[] = [];
  while (at < file.length) {
    const length = file.readUInt32BE(at);
    const type = file.toString("ascii", at + 4, at + 8);
    const data = file.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0)
        throw new Error("Only 8-bit RGBA PNGs without interlacing are read.");
    }
    if (type === "IDAT") idat.push(data);
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 4 + 1);
    if (raw[row] !== 0)
      throw new Error("Only PNGs without line filters are read.");
    rgba.set(raw.subarray(row + 1, row + 1 + width * 4), y * width * 4);
  }
  return { width, height, rgba };
}
