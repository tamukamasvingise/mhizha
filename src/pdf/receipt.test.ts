import { describe, expect, it } from "vitest";
import { emptyBusiness } from "../setup/store";
import { receiptHtml, type ReceiptPrint } from "./receipt";

// The Receipt PDF is checked through the page it is made from.

const receipt: ReceiptPrint = {
  number: "REC-0001",
  issueDate: "2026-11-27",
  dateReceived: "2026-11-25",
  business: {
    ...emptyBusiness(),
    name: "Demo Building Services",
    whatWeDo: "Electrical installations",
  },
  customer: {
    name: "Harare Gardens Lodge",
    address: "1 Example Drive, Harare",
    phones: ["077 123 4567"],
  },
  sumInWords: "One hundred and twenty US dollars only",
  method: "bank-transfer",
  otherDescription: "",
  amount: 12_000,
  beingPaymentFor: "INV-0001 and INV-0002",
  lines: [
    {
      appliedTo: "INV-0001",
      jobTitle: "Staff cottages rewiring",
      total: 10_000,
      amount: 10_000,
      balanceLeft: 0,
    },
    {
      appliedTo: "INV-0002",
      jobTitle: "Borehole pump",
      total: 5_000,
      amount: 2_000,
      balanceLeft: 3_000,
    },
  ],
};

const noAssets = { logo: null, signature: null, fonts: null };

function pageTexts(html: string): string[] {
  return html
    .split('<section class="page')
    .slice(1)
    .map((p) =>
      p
        .replace(/^[^>]*>/, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim(),
    );
}

describe("the Receipt signature section", () => {
  const farai = {
    name: "Farai Chikore",
    position: "Director",
    signatureFileId: "f1",
  };
  const last = (p: ReceiptPrint) =>
    pageTexts(receiptHtml(p, noAssets).html).at(-1)!;

  it('prints "Received by", the name and position, and no contact line', () => {
    expect(last({ ...receipt, signedBy: farai })).toContain(
      "Received by Farai Chikore Director Electrical installations RECEIPT REC-0001",
    );
  });

  it('prints "Issued by" on a Receipt for an applied Deposit or Credit, leaving an empty position out', () => {
    const applied = {
      title: "Deposit applied",
      notice: "No new money was received.",
    };
    expect(
      last({
        ...receipt,
        applied,
        method: null,
        signedBy: { ...farai, position: "" },
      }),
    ).toContain(
      "Issued by Farai Chikore Electrical installations RECEIPT REC-0001",
    );
  });

  it("keeps the section on the last page of a long Receipt", () => {
    const lines = Array.from({ length: 70 }, (_, i) => ({
      appliedTo: `INV-${i}`,
      jobTitle: "Job",
      total: 100,
      amount: 100,
      balanceLeft: 0,
    }));
    const texts = pageTexts(
      receiptHtml({ ...receipt, lines, signedBy: farai }, noAssets).html,
    );
    expect(texts.length).toBeGreaterThan(1);
    expect(texts.at(-1)).toContain("Received by Farai Chikore Director");
  });
});

describe("the Receipt page", () => {
  it("prints the Customer's numbers with their tags in front", () => {
    const [text] = pageTexts(
      receiptHtml(
        {
          ...receipt,
          customer: {
            ...receipt.customer,
            phones: ["Business 024 270 1234", "077 123 4567"],
          },
        },
        noAssets,
      ).html,
    );
    expect(text).toContain(
      "Address / Phone 1 Example Drive, Harare · Business 024 270 1234 · 077 123 4567",
    );
  });

  it("prints who paid, the sum in words, the method, the amount and what it paid", () => {
    const { html, pages } = receiptHtml(receipt, noAssets);
    expect(pages).toBe(1);
    const [text] = pageTexts(html);
    expect(text).toContain("Demo Building Services");
    expect(text).toContain("RECEIPT");
    expect(text).toContain(
      "Receipt No. REC-0001 Date 27 Nov 2026 Date received 25 Nov 2026",
    );
    expect(text).toContain("Received from Harare Gardens Lodge");
    expect(text).toContain(
      "Address / Phone 1 Example Drive, Harare · 077 123 4567",
    );
    expect(text).toContain("The sum of One hundred and twenty US dollars only");
    expect(text).toContain("Being payment for INV-0001 and INV-0002");
    expect(text).toContain(
      "Payment method Cash ✓ Bank transfer Card (swipe) EcoCash InnBucks Other",
    );
    expect(text).toContain("US$ 120.00");
    expect(html).not.toContain("USD");
    expect(text).toContain(
      "Applied to Job Total (US$) Paid now (US$) Balance left (US$)",
    );
    expect(text).toContain(
      "INV-0001 Staff cottages rewiring 100.00 100.00 0.00",
    );
    expect(text).toContain("INV-0002 Borehole pump 50.00 20.00 30.00");
    expect(text).toContain("Received by");
    expect(text).toContain("RECEIPT REC-0001 Page 1 of 1");
  });

  it("shows the Date received only when it differs from the Receipt date", () => {
    const [text] = pageTexts(
      receiptHtml({ ...receipt, dateReceived: "2026-11-27" }, noAssets).html,
    );
    expect(text).not.toContain("Date received");
  });

  it("ticks Other and says how they paid", () => {
    const [text] = pageTexts(
      receiptHtml(
        { ...receipt, method: "other", otherDescription: "Cheque" },
        noAssets,
      ).html,
    );
    expect(text).toContain("InnBucks ✓ Other: Cheque");
  });

  it("continues a long Receipt on more pages, with the signature after the last line only", () => {
    const lines = Array.from({ length: 70 }, (_, i) => ({
      appliedTo: `INV-${String(i + 1).padStart(4, "0")}`,
      jobTitle: "Work",
      total: 1_000,
      amount: 1_000,
      balanceLeft: 0,
    }));
    const { html, pages } = receiptHtml(
      { ...receipt, lines, amount: 70_000 },
      noAssets,
    );
    expect(pages).toBeGreaterThan(1);
    const texts = pageTexts(html);
    expect(texts).toHaveLength(pages);
    texts.forEach((t, i) =>
      expect(t).toContain(`RECEIPT REC-0001 Page ${i + 1} of ${pages}`),
    );
    expect(texts[1]).toContain("RECEIPT REC-0001 · continued");
    expect(texts.slice(0, -1).some((t) => t.includes("Received by"))).toBe(
      false,
    );
    expect(texts.at(-1)).toContain("Received by");
    expect(texts.join(" ").match(/INV-\d{4} Work/g)).toHaveLength(70);
  });
});

describe('a "Deposit applied" Receipt page', () => {
  const applied: ReceiptPrint = {
    ...receipt,
    number: "REC-0023",
    dateReceived: "2026-11-27",
    method: null,
    amount: 50_000,
    sumInWords: "Five hundred US dollars only",
    beingPaymentFor: "INV-0009",
    lines: [
      {
        appliedTo: "INV-0009",
        jobTitle: "Electric fence",
        total: 71_548,
        amount: 50_000,
        balanceLeft: 21_548,
      },
    ],
    applied: {
      title: "Deposit applied",
      notice:
        "No new money was received. This applies the Deposit paid on REC-0018 (12 Nov 2026) to the Invoice below.",
    },
  };

  it("has a subtitle and the notice naming the original Receipt, and no Payment method", () => {
    const [text] = pageTexts(receiptHtml(applied, noAssets).html);
    expect(text).toContain("RECEIPT Deposit applied");
    expect(text).toContain(
      "No new money was received. This applies the Deposit paid on REC-0018 (12 Nov 2026) to the Invoice below.",
    );
    expect(text).toContain("Customer Harare Gardens Lodge");
    expect(text).not.toContain("Received from");
    expect(text).not.toContain("Being payment for");
    expect(text).not.toContain("Payment method");
    expect(text).not.toContain("Bank transfer");
    expect(text).toContain("US$ 500.00");
    expect(text).toContain(
      "Applied to Job Total (US$) Applied now (US$) Balance left (US$)",
    );
    expect(text).toContain("INV-0009 Electric fence 715.48 500.00 215.48");
    expect(text).toContain("Issued by");
  });
});

describe("the CANCELLED copy of a Receipt", () => {
  it("is stamped on every page with the date and reason, and never adds a page", () => {
    const lines = Array.from({ length: 70 }, (_, i) => ({
      appliedTo: `INV-${String(i + 1).padStart(4, "0")}`,
      jobTitle: "Work",
      total: 1_000,
      amount: 1_000,
      balanceLeft: 0,
    }));
    const long = { ...receipt, lines, amount: 70_000 };
    const copy = receiptHtml(
      {
        ...long,
        cancelled: {
          date: "2026-11-28",
          reason: "Cheque bounced",
          replacedBy: null,
        },
      },
      noAssets,
    );
    expect(copy.pages).toBe(receiptHtml(long, noAssets).pages);
    const texts = pageTexts(copy.html);
    expect(texts).toHaveLength(copy.pages);
    texts.forEach((t) =>
      expect(t).toContain("CANCELLED 28 Nov 2026 · Cheque bounced."),
    );
  });
});
