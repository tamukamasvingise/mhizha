// Document PDFs (Invoices, Quotations, Receipts and Refunds) on the phone (spec section 10).
// App only: the pages themselves are made in pdf/invoice.ts and pdf/receipt.ts. An Issued Document's PDF is made once, kept in the app's
// own `pdfs` folder with its checksum, and never made again or overwritten;
// sharing sends that same file. A Draft is only ever previewed.
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Db } from '../../db';
import type { Documents } from '..';
import { payments } from '../../payments';
import { printAssets, printWithRetries } from '../../pdf/files';
import { invoiceHtml } from '../../pdf/invoice';
import { receiptHtml, refundHtml } from '../../pdf/receipt';
import { fileRecord, saveFile } from '../../setup/store';

const FOLDER = 'pdfs';

/** The page an Issued Document prints, by its type, from its frozen copy; `asCancelled` gives its CANCELLED copy. */
function pageOf(db: Db, docs: Documents, id: string, asCancelled = false): { number: string; html: string } {
  const type = docs.issued(id).type;
  if (type === 'REF') {
    const r = payments(db, Date.now).refundPrintable(id, { asCancelled });
    return { number: r.number, html: refundHtml(r, printAssets(db, r)).html };
  }
  if (type === 'REC') {
    const r = payments(db, Date.now).printable(id, { asCancelled });
    return { number: r.number, html: receiptHtml(r, printAssets(db, r)).html };
  }
  const printed = docs.printable(id, { asCancelled });
  return { number: printed.number!, html: invoiceHtml(printed, printAssets(db, printed)).html };
}

const making = new Map<string, Promise<string>>();

/**
 * The PDF of an Issued Document: made from its frozen copy the first time it is
 * asked for (right after issuing), then always the same file. Returns the file record's ID.
 */
export function documentPdf(db: Db, docs: Documents, id: string): Promise<string> {
  const have = docs.issued(id).pdfFileId;
  if (have) return Promise.resolve(have);
  let job = making.get(id);
  if (!job) {
    job = makeDocumentPdf(db, docs, id).finally(() => making.delete(id));
    making.set(id, job);
  }
  return job;
}

async function makeDocumentPdf(db: Db, docs: Documents, id: string): Promise<string> {
  const { number, html } = pageOf(db, docs, id);
  const made = new File(await printWithRetries(html));
  // Each Document gets its own folder, so the shared file keeps a plain name ("INV-0001.pdf").
  const dir = new Directory(Paths.document, FOLDER, id);
  if (!dir.exists) dir.create({ intermediates: true });
  const name = `${number}.pdf`;
  const kept = new File(dir, name);
  if (kept.exists) kept.delete(); // left by an earlier try that was never recorded
  await made.move(kept);
  const checksum = await kept.digest('SHA-256');
  const size = kept.size;
  return db.transaction(() => {
    const fileId = saveFile(db, { kind: 'pdf', path: `${FOLDER}/${id}/${name}`, checksum, size });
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
export function cancelledPdf(db: Db, docs: Documents, id: string): Promise<string> {
  const mark = docs.cancelMark(id);
  if (!mark) return Promise.reject(new Error(`Document ${id} is not Cancelled`));
  const replacedBy = mark.replacedBy ?? '';
  const have = db.get('SELECT file_id FROM cancelled_pdf WHERE document_id = ? AND replaced_by = ?', [id, replacedBy]);
  if (have) return Promise.resolve(String(have.file_id));
  const key = `${id}|cancelled|${replacedBy}`;
  let job = making.get(key);
  if (!job) {
    job = makeCancelledPdf(db, docs, id, replacedBy).finally(() => making.delete(key));
    making.set(key, job);
  }
  return job;
}

async function makeCancelledPdf(db: Db, docs: Documents, id: string, replacedBy: string): Promise<string> {
  const { number, html } = pageOf(db, docs, id, true);
  const made = new File(await printWithRetries(html));
  const dir = new Directory(Paths.document, FOLDER, id, replacedBy ? `cancelled-${replacedBy}` : 'cancelled');
  if (!dir.exists) dir.create({ intermediates: true });
  const name = `${number} CANCELLED.pdf`;
  const kept = new File(dir, name);
  if (kept.exists) kept.delete(); // left by an earlier try that was never recorded
  await made.move(kept);
  const checksum = await kept.digest('SHA-256');
  const size = kept.size;
  return db.transaction(() => {
    const fileId = saveFile(db, { kind: 'pdf', path: `${FOLDER}/${id}/${dir.name}/${name}`, checksum, size });
    db.insert('cancelled_pdf', { document_id: id, file_id: fileId, replaced_by: replacedBy });
    return fileId;
  });
}

/** Opens the Share menu with the Issued Document's PDF: its CANCELLED copy once it is Cancelled. */
export async function shareDocumentPdf(db: Db, docs: Documents, id: string): Promise<void> {
  const fileId = docs.cancelMark(id) ? await cancelledPdf(db, docs, id) : await documentPdf(db, docs, id);
  const r = fileRecord(db, fileId);
  const file = r ? new File(Paths.document, r.path) : null;
  if (!file?.exists) throw new Error('The PDF file is missing.');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: `Share ${docs.issued(id).number}` });
}
