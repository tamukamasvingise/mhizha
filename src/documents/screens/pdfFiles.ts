// Document PDFs (Invoices, Quotations, Receipts and Refunds) on the phone (spec section 10).
// App only: the pages themselves are made in pdf/invoice.ts and pdf/receipt.ts. An Issued Document's PDF is made once, kept in the app's
// own `pdfs` folder with its checksum, and never made again or overwritten,
// except from its frozen copy when the file has gone missing. Sharing sends a
// copy of that file under a name a Customer can find. A Draft is only ever previewed.
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { Db } from "../../db";
import type { Documents } from "..";
import { payments } from "../../payments";
import { DOCUMENT_TYPES } from "../../numbers";
import { printAssets, printWithRetries } from "../../pdf/files";
import { invoiceHtml, type PrintAssets } from "../../pdf/invoice";
import { receiptHtml, refundHtml } from "../../pdf/receipt";
import { fileRecord, saveFile } from "../../setup/store";

const FOLDER = "pdfs";
const SHARE_FOLDER = "share";

/** What an Issued Document prints, by its type, from its frozen copy; `asCancelled` gives its CANCELLED copy. */
function printOf(db: Db, docs: Documents, id: string, asCancelled = false) {
  const type = docs.issued(id).type;
  if (type === "REF") {
    const r = payments(db, Date.now).refundPrintable(id, { asCancelled });
    return { type, print: r, html: (a: PrintAssets) => refundHtml(r, a).html };
  }
  if (type === "REC") {
    const r = payments(db, Date.now).printable(id, { asCancelled });
    return { type, print: r, html: (a: PrintAssets) => receiptHtml(r, a).html };
  }
  const r = docs.printable(id, { asCancelled });
  return { type, print: r, html: (a: PrintAssets) => invoiceHtml(r, a).html };
}

/** The page an Issued Document prints; `asCancelled` gives its CANCELLED copy. */
async function pageOf(
  db: Db,
  docs: Documents,
  id: string,
  asCancelled = false,
): Promise<{ number: string; html: string }> {
  const { print, html } = printOf(db, docs, id, asCancelled);
  return { number: print.number!, html: html(await printAssets(db, print)) };
}

/** Prints the page and moves the PDF to `kept`, replacing what an earlier try left there. Returns its checksum and size. */
async function printTo(
  html: string,
  kept: File,
): Promise<{ checksum: string; size: number }> {
  const made = new File(await printWithRetries(html));
  const dir = kept.parentDirectory;
  if (!dir.exists) dir.create({ intermediates: true });
  if (kept.exists) kept.delete(); // left by an earlier try that was never recorded
  await made.move(kept);
  return { checksum: await kept.digest("SHA-256"), size: kept.size };
}

const making = new Map<string, Promise<string>>();

/**
 * The PDF of an Issued Document: made from its frozen copy the first time it is
 * asked for (right after issuing), then always the same file. Returns the file record's ID.
 */
export function documentPdf(
  db: Db,
  docs: Documents,
  id: string,
): Promise<string> {
  const have = docs.issued(id).pdfFileId;
  if (have) return Promise.resolve(have);
  let job = making.get(id);
  if (!job) {
    job = makeDocumentPdf(db, docs, id).finally(() => making.delete(id));
    making.set(id, job);
  }
  return job;
}

async function makeDocumentPdf(
  db: Db,
  docs: Documents,
  id: string,
): Promise<string> {
  const { number, html } = await pageOf(db, docs, id);
  // Each Document gets its own folder, so its file keeps a plain name ("INV-0001.pdf").
  const name = `${number}.pdf`;
  const { checksum, size } = await printTo(
    html,
    new File(Paths.document, FOLDER, id, name),
  );
  return db.transaction(() => {
    const fileId = saveFile(db, {
      kind: "pdf",
      path: `${FOLDER}/${id}/${name}`,
      checksum,
      size,
    });
    docs.setPdf(id, fileId);
    return fileId;
  });
}

/**
 * The CANCELLED copy of a Cancelled Document's PDF: the same pages, stamped
 * with the date, reason and replacement number. The original PDF is kept as
 * it was. Made once for each replacement number it prints (none, then the
 * replacement's once it is Issued). Returns the file record's ID.
 */
export function cancelledPdf(
  db: Db,
  docs: Documents,
  id: string,
): Promise<string> {
  const mark = docs.cancelMark(id);
  if (!mark)
    return Promise.reject(new Error(`Document ${id} is not Cancelled`));
  const replacedBy = mark.replacedBy ?? "";
  const have = db.get(
    "SELECT file_id FROM cancelled_pdf WHERE document_id = ? AND replaced_by = ?",
    [id, replacedBy],
  );
  if (have) return Promise.resolve(String(have.file_id));
  const key = `${id}|cancelled|${replacedBy}`;
  let job = making.get(key);
  if (!job) {
    job = makeCancelledPdf(db, docs, id, replacedBy).finally(() =>
      making.delete(key),
    );
    making.set(key, job);
  }
  return job;
}

async function makeCancelledPdf(
  db: Db,
  docs: Documents,
  id: string,
  replacedBy: string,
): Promise<string> {
  const { number, html } = await pageOf(db, docs, id, true);
  const folder = replacedBy ? `cancelled-${replacedBy}` : "cancelled";
  const name = `${number} CANCELLED.pdf`;
  const { checksum, size } = await printTo(
    html,
    new File(Paths.document, FOLDER, id, folder, name),
  );
  return db.transaction(() => {
    const fileId = saveFile(db, {
      kind: "pdf",
      path: `${FOLDER}/${id}/${folder}/${name}`,
      checksum,
      size,
    });
    db.insert("cancelled_pdf", {
      document_id: id,
      file_id: fileId,
      replaced_by: replacedBy,
    });
    return fileId;
  });
}

/**
 * The kept PDF, made again from the frozen copy when its file has gone missing
 * (cleared by hand, or not in a Backup). The frozen copy prints the same pages,
 * so the file record keeps its ID and gets the new checksum and size.
 */
async function keptPdf(
  db: Db,
  docs: Documents,
  id: string,
  fileId: string,
  asCancelled: boolean,
): Promise<File> {
  const r = fileRecord(db, fileId);
  if (!r) throw new Error("The PDF file is missing.");
  const file = new File(Paths.document, r.path);
  if (file.exists) return file;
  const key = `${fileId}|again`;
  let job = making.get(key);
  if (!job) {
    job = (async () => {
      const { html } = await pageOf(db, docs, id, asCancelled);
      const { checksum, size } = await printTo(html, file);
      db.update("file", fileId, { checksum, size });
      return fileId;
    })().finally(() => making.delete(key));
    making.set(key, job);
  }
  await job;
  return new File(Paths.document, r.path);
}

/** Leaves out what file names cannot hold on Android, Windows or a Mac, and cuts a part that runs long. */
function safePart(text: string, max: number): string {
  const safe = text
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "");
  return safe.length > max ? safe.slice(0, max).trimEnd() : safe;
}

/** The name a shared PDF goes out under: "Business - Invoice INV-0001 - Customer.pdf". */
export function sharedPdfName(p: {
  business: string;
  type: string;
  number: string;
  customer: string;
  cancelled?: boolean;
}): string {
  const parts = [
    safePart(p.business, 40),
    safePart(`${p.type} ${p.number}`, 30),
    safePart(p.customer, 40),
  ].filter(Boolean);
  return `${parts.join(" - ")}${p.cancelled ? " CANCELLED" : ""}.pdf`;
}

/** Opens the Share menu with the Issued Document's PDF: its CANCELLED copy once it is Cancelled. */
export async function shareDocumentPdf(
  db: Db,
  docs: Documents,
  id: string,
): Promise<void> {
  const cancelled = docs.cancelMark(id) !== null;
  const fileId = cancelled
    ? await cancelledPdf(db, docs, id)
    : await documentPdf(db, docs, id);
  const kept = await keptPdf(db, docs, id, fileId, cancelled);
  const { type, print } = printOf(db, docs, id, cancelled);
  const name = sharedPdfName({
    business: print.business.name,
    type: DOCUMENT_TYPES[type].name,
    number: print.number!,
    customer: print.customer.name,
    cancelled,
  });
  // Shared from a copy in the cache under its full name; the kept file stays as it is.
  const dir = new Directory(Paths.cache, SHARE_FOLDER);
  if (!dir.exists) dir.create({ intermediates: true });
  const out = new File(dir, name);
  if (out.exists) out.delete();
  await kept.copy(out);
  await Sharing.shareAsync(out.uri, {
    mimeType: "application/pdf",
    dialogTitle: `Share ${print.number}`,
  });
}
