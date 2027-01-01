// Printing a page to an A4 PDF on the phone (spec section 10). App only: the
// pages themselves are made in invoice.ts and receipt.ts; documents/screens/pdfFiles.ts
// keeps each Issued Document's PDF.
import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import type { Db } from "../db";
import { fileRecord, type BusinessDetails } from "../setup/store";
import type { Signer } from "../setup/user";
import { loadFontFiles } from "./fonts";
import { PAGE, type PrintAssets } from "./invoice";

const MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  svg: "image/svg+xml",
};

// Kept pictures are never overwritten (a new picture is a new file record), so
// each is read once, off the screen's thread, and kept here by its file ID.
const pictures = new Map<string, Promise<string | null>>();

/** A kept picture as a data: URI, or null when it is missing or cannot be read. */
function pictureUri(db: Db, id: string | null): Promise<string | null> {
  if (!id) return Promise.resolve(null);
  const r = fileRecord(db, id);
  if (!r) return Promise.resolve(null);
  const mime = MIME[r.path.split(".").pop()!.toLowerCase()];
  if (!mime) return Promise.resolve(null);
  let read = pictures.get(id);
  if (!read) {
    read = new File(Paths.document, r.path).base64().then(
      (data) => `data:${mime};base64,${data}`,
      () => {
        pictures.delete(id); // try again next time: the file may come back with a Restore
        return null;
      },
    );
    pictures.set(id, read);
  }
  return read;
}

/** The Business's logo, the signature it is signed with and the fonts a page needs, all inside the page. */
export async function printAssets(
  db: Db,
  p: { business: BusinessDetails; signedBy?: Signer | null },
): Promise<PrintAssets> {
  const [logo, signature, fonts] = await Promise.all([
    pictureUri(db, p.business.logoFileId),
    pictureUri(db, p.signedBy?.signatureFileId ?? null),
    loadFontFiles(p.business.font),
  ]);
  return { logo, signature, fonts };
}

/** Turns the page into an A4 PDF in the cache folder; returns its address. */
export async function printHtml(html: string): Promise<string> {
  // 595 x 843 comes out as 595 x 842 points (A4) after WebView's rounding.
  const { uri } = await Print.printToFileAsync({
    html,
    width: PAGE.width,
    height: 843,
    textZoom: 100,
  });
  return uri;
}

/**
 * Prints, trying again twice: the phone's WebView now and then fails a print
 * (Android 10's WebView mishandles the file it writes to), and the next try works.
 */
export async function printWithRetries(html: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      const uri = await withTimeout(printHtml(html), PRINT_TIMEOUT_MS);
      const file = new File(uri);
      if (file.exists && file.size > 0) return uri;
      throw new Error("The printed PDF is empty.");
    } catch (e) {
      if (attempt >= 3) throw e;
      console.warn(
        `MHIZHA_PDF_ERROR try ${attempt}: ${e instanceof Error ? e.message : String(e)}`,
      );
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

// Android 10's WebView now and then never finishes a print; give up on that try and print again.
const PRINT_TIMEOUT_MS = 30_000;

function withTimeout<T>(job: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`The print took more than ${ms / 1000} s.`)),
      ms,
    );
    job.then(
      (v) => (clearTimeout(timer), resolve(v)),
      (e: unknown) => (clearTimeout(timer), reject(e)),
    );
  });
}
