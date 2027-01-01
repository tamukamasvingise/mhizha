// The logo and signature files on the phone. Each is copied into the app's own
// `files` folder under a new name and recorded with its checksum; a new
// picture is a new file, never an overwrite. Paths are kept relative to the
// app's document folder so a Restore on another phone finds them.
import { getRandomBytes } from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import { uuidv7, type Db } from "../db";
import { InputError } from "../core";
import type { PlainDate } from "../dates";
import {
  businessDetails,
  fileRecord,
  saveBusinessDetails,
  saveFile,
  type FileKind,
} from "./store";

const FOLDER = "files";
/** Big enough for any logo; keeps Backups small. */
export const MAX_PICTURE_BYTES = 2 * 1024 * 1024;

function newFile(ext: string): { file: File; path: string } {
  const dir = new Directory(Paths.document, FOLDER);
  if (!dir.exists) dir.create({ intermediates: true });
  const name = `${uuidv7(Date.now(), getRandomBytes)}.${ext}`;
  return { file: new File(dir, name), path: `${FOLDER}/${name}` };
}

async function keep(
  db: Db,
  kind: FileKind,
  file: File,
  path: string,
  size = file.size,
): Promise<string> {
  const checksum = await file.digest("SHA-256");
  return saveFile(db, { kind, path, checksum, size });
}

// A logo is kept at the largest size a PDF prints it: the faint logo behind
// the page is 340 pt across, at 2 pixels a point. Smaller files keep PDFs and
// Backups small and quick to make.
export const LOGO_MAX_PX = 680;

export type Size = { width: number; height: number };

/** The phone's picture tools: a picture's size, and a smaller copy of it (its address). */
export type Pictures = {
  size(uri: string): Promise<Size>;
  shrink(uri: string, to: Size, png: boolean): Promise<string>;
};

/** The size a logo is kept at, its shape kept; null when it is that small already. */
export function shrunkSize({ width, height }: Size): Size | null {
  const longest = Math.max(width, height);
  if (longest <= LOGO_MAX_PX) return null;
  const scale = LOGO_MAX_PX / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** A picture on the phone: its address, and whether it is a PNG (else a JPEG). */
export type Picture = { uri: string; png: boolean };

/** A logo at the PDF size: the same file when it is small enough, else a smaller copy. */
async function atPdfSize(source: Picture, pictures: Pictures): Promise<File> {
  const to = shrunkSize(await pictures.size(source.uri));
  return new File(
    to ? await pictures.shrink(source.uri, to, source.png) : source.uri,
  );
}

/** Keeps a copy of a PNG or JPEG picture; a logo is kept at the PDF size. */
export async function keepPicture(
  db: Db,
  kind: FileKind,
  source: Picture,
  pictures: Pictures,
): Promise<string> {
  const { png } = source;
  const picture =
    kind === "logo" ? await atPdfSize(source, pictures) : new File(source.uri);
  if (picture.size > MAX_PICTURE_BYTES)
    throw new InputError({
      picture: "That picture is too big. Pick one under 2 MB.",
    });
  const { file, path } = newFile(png ? "png" : "jpg");
  await picture.copy(file);
  return keep(db, kind, file, path);
}

/** Lets the User pick a PNG or JPEG picture and keeps a copy. Null if they cancel. */
export async function pickPicture(
  db: Db,
  kind: FileKind,
  pictures: Pictures,
): Promise<string | null> {
  const picked = await File.pickFileAsync({
    mimeTypes: ["image/png", "image/jpeg"],
  });
  if (picked.canceled) return null;
  const source = picked.result;
  return keepPicture(
    db,
    kind,
    { uri: source.uri, png: source.type === "image/png" },
    pictures,
  );
}

/**
 * A logo kept before logos were shrunk is shrunk once: the Business's details
 * get the smaller copy from `today`, and the old file stays for the details in
 * effect before. True when it was shrunk.
 */
export async function shrinkLargeLogo(
  db: Db,
  pictures: Pictures,
  today: PlainDate,
): Promise<boolean> {
  const b = businessDetails(db);
  const r = b?.logoFileId ? fileRecord(db, b.logoFileId) : null;
  if (!b || !r) return false;
  const kept = new File(Paths.document, r.path);
  if (!kept.exists) return false;
  const source = { uri: kept.uri, png: r.path.toLowerCase().endsWith(".png") };
  const smaller = await atPdfSize(source, pictures);
  if (smaller.uri === kept.uri) return false;
  const { file, path } = newFile(source.png ? "png" : "jpg");
  await smaller.copy(file);
  const id = await keep(db, "logo", file, path);
  saveBusinessDetails(db, { ...b, logoFileId: id }, today);
  return true;
}

/** Keeps a drawn signature (SVG text). */
export async function keepSignature(db: Db, svg: string): Promise<string> {
  const { file, path } = newFile("svg");
  file.create();
  file.write(svg);
  // Counted from the text: straight after the write, Android can still report the file as empty.
  return keep(
    db,
    "signature",
    file,
    path,
    new TextEncoder().encode(svg).length,
  );
}

/** The file's address on this phone, for showing it. */
export function fileUri(db: Db, id: string): string | null {
  const r = fileRecord(db, id);
  return r ? new File(Paths.document, r.path).uri : null;
}

/** The text of a kept SVG file, or null if it cannot be read. */
export function fileText(db: Db, id: string): string | null {
  const r = fileRecord(db, id);
  if (!r) return null;
  try {
    return new File(Paths.document, r.path).textSync();
  } catch {
    return null;
  }
}
