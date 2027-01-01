import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../../db";
import { disk, File, Paths, shared, wipePhone } from "../../fakes/expoFiles";
import { noAddress, people } from "../../people";
import {
  emptyBusiness,
  fileRecord,
  saveBusinessDetails,
  saveFile,
  startNew,
} from "../../setup/store";
import { freshDb, signedUser } from "../../testing";
import { documents, type Documents } from "..";
import { documentPdf, sharedPdfName, shareDocumentPdf } from "./pdfFiles";

vi.mock("expo-file-system", () => import("../../fakes/expoFiles"));
vi.mock("expo-print", () => import("../../fakes/expoFiles"));
vi.mock("expo-sharing", () => import("../../fakes/expoFiles"));

const now = Date.UTC(2026, 10, 27, 12, 0, 0);
let db: Db;
let d: Documents;
let invoice: string;
let tendai: string;

beforeEach(() => {
  wipePhone();
  db = freshDb(() => now);
  startNew(db, "2026-11-27");
  const logo = new File(Paths.document, "files/logo.png");
  logo.write("the logo");
  const logoFileId = saveFile(db, {
    kind: "logo",
    path: "files/logo.png",
    checksum: "ab12",
    size: 8,
  });
  saveBusinessDetails(
    db,
    {
      ...emptyBusiness(),
      name: "Demo Building Services",
      phones: [{ number: "077 000 0000", tag: "" }],
      logoFileId,
    },
    "2026-11-27",
  );
  signedUser(db, { name: "Farai Chikore", position: "Director" });
  const p = people(db, () => "2026-11-27");
  tendai = p.addCustomer({
    kind: "person",
    name: "Tendai Moyo",
    phones: [{ number: "077 123 4567", tag: "" }],
    whatsapp: "",
    email: "",
    address: { ...noAddress, city: "Harare" },
    taxNumber: "",
    firstSiteName: "Home",
    note: "",
  });
  d = documents(db, () => now);
  invoice = d.newInvoice(tendai);
  d.setJob(
    invoice,
    p.addJob(tendai, {
      title: "Kitchen rewiring",
      siteId: p.sites(tendai)[0]!.id,
    }),
  );
  d.setLines(invoice, [
    {
      priceListItemId: null,
      description: "Labour",
      unit: "day",
      quantity: 2_000,
      unitPrice: 4_500,
    },
  ]);
  d.issue(invoice);
});

const keptFile = (fileId: string) =>
  new File(Paths.document, fileRecord(db, fileId)!.path);

describe("sharing an Issued Document's PDF", () => {
  it("sends the PDF made at issue, with the logo and fonts inside", async () => {
    const fileId = await documentPdf(db, d, invoice);
    await shareDocumentPdf(db, d, invoice);
    expect(shared).toHaveLength(1);
    expect(shared[0]!.text).toBe(keptFile(fileId).textSync());
    expect(shared[0]!.text).toContain(
      `data:image/png;base64,${Buffer.from("the logo").toString("base64")}`,
    );
    expect(shared[0]!.text).toContain("@font-face");
  });

  it("makes a missing PDF file again from the frozen copy, then shares the same PDF", async () => {
    const fileId = await documentPdf(db, d, invoice);
    const first = keptFile(fileId).textSync();
    // The Business changes after issuing; the PDF still prints what was issued.
    saveBusinessDetails(
      db,
      {
        ...emptyBusiness(),
        name: "New Name Builders",
        phones: [{ number: "077 000 0000", tag: "" }],
      },
      "2026-11-28",
    );
    keptFile(fileId).delete();

    await shareDocumentPdf(db, d, invoice);

    expect(shared).toHaveLength(1);
    expect(shared[0]!.text).toBe(first);
    expect(keptFile(fileId).textSync()).toBe(first);
    expect(fileRecord(db, fileId)!.size).toBe(keptFile(fileId).size);
    expect(d.issued(invoice).pdfFileId).toBe(fileId);
  });

  it("names the shared file from the Business, the Document type, its number and the Customer", async () => {
    await shareDocumentPdf(db, d, invoice);
    expect(shared[0]!.name).toBe(
      "Demo Building Services - Invoice INV-0001 - Tendai Moyo.pdf",
    );
  });

  it("leaves the kept PDF where it was", async () => {
    const fileId = await documentPdf(db, d, invoice);
    await shareDocumentPdf(db, d, invoice);
    expect(fileRecord(db, fileId)!.path).toBe(`pdfs/${invoice}/INV-0001.pdf`);
    expect(disk.files.has(keptFile(fileId).uri)).toBe(true);
  });
});

describe("a shared PDF name", () => {
  it("is safe for file names on any phone or computer", () => {
    expect(
      sharedPdfName({
        business: 'A/B "Best" Builders: Ltd.',
        type: "Receipt",
        number: "REC-0003",
        customer: "Moyo <Jr> | Sons?",
      }),
    ).toBe("AB Best Builders Ltd - Receipt REC-0003 - Moyo Jr Sons.pdf");
  });

  it("marks a Cancelled copy and leaves out a blank part", () => {
    expect(
      sharedPdfName({
        business: "  ",
        type: "Quotation",
        number: "QUO-0002",
        customer: "Tendai Moyo",
        cancelled: true,
      }),
    ).toBe("Quotation QUO-0002 - Tendai Moyo CANCELLED.pdf");
  });

  it("is never too long for the phone", () => {
    const name = sharedPdfName({
      business: "B".repeat(200),
      type: "Invoice",
      number: "INV-0001",
      customer: "C".repeat(200),
    });
    expect(name.length).toBeLessThanOrEqual(120);
    expect(name).toMatch(/ - Invoice INV-0001 - C+\.pdf$/);
  });
});

describe("removing a Customer's personal details", () => {
  it("leaves their Issued Documents and PDFs exactly as issued", async () => {
    const fileId = await documentPdf(db, d, invoice);
    const before = {
      issued: d.issued(invoice),
      pdf: keptFile(fileId).textSync(),
    };
    expect(before.pdf).toContain("077 123 4567");

    people(db, () => "2026-11-28").removePersonalDetails(tendai);

    expect(d.issued(invoice)).toEqual(before.issued);
    expect(keptFile(fileId).textSync()).toBe(before.pdf);
    // A PDF made again from the frozen copy is still the one issued.
    keptFile(fileId).delete();
    await shareDocumentPdf(db, d, invoice);
    expect(shared[0]!.text).toBe(before.pdf);
  });
});
