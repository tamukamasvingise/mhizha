# Who signs and authorises: the person behind the Business

Research for [issue 11](../issues/11-who-signs-and-authorises.md). Researched 2026-12-04.

## Question

Who signs or authorises each kind of business Document in a small construction or trade business (Zimbabwe first, then elsewhere)? What does a name, title or signature mean, what does a Customer expect to see, and which Mhizha actions should carry the person's name or signature: for a sole operator, and for a clerk preparing work for the owner?

## Short answer

- **No law found requires a handwritten signature on a Quotation, Invoice, Receipt, Refund or credit note.** Tax invoice rules (Zimbabwe, South Africa, UK) list the **Business's** particulars, not a person's name or signature.
- **The Business is the party to the document, and whoever acts with its authority binds it.** Zimbabwe's Companies and Other Business Entities Act says a document is validly signed by "any person acting under its authority, express or implied". No seal or stamp is needed.
- **A signature is evidence and a commercial courtesy, not a legal condition.** It says "this person, for the Business, stands behind this". Customers (especially companies, schools and government buyers) expect a named contact and a signature on Quotations and Receipts, and often a stamp. That is custom, not law.
- **In Mhizha the signer is always the User acting for the Business.** The person's name sits under a role label; the Business's name stays the legal party.

## Findings

### 1. Zimbabwe: tax invoices name the Business, not a person

ZIMRA's page on the Fiscal Tax Invoice lists its required features from section 20 of the VAT Act [Chapter 23:12]: the words "Fiscal Tax Invoice"; the supplier's name, address, VAT and Business Partner number; the recipient's name and address (and numbers if registered); a serial number and issue date; description; quantity; currency; and value, tax and consideration. **No signature and no individual's name** are listed. ([ZIMRA, "Fiscal tax invoice"](https://www.zimra.co.zw/news/2240-fiscal-tax-invoice))

ZIMRA's VAT mechanics page adds: issue within 30 days of the supply; not required under US$10 or ZiG equivalent; credit and debit notes are supporting documents for input tax. Again no signature. ([ZIMRA, "Mechanics of VAT"](https://www.zimra.co.zw/domestic-taxes/vat/mechanics-of-vat))

A Fiscal Tax Invoice must come from a fiscal device registered with ZIMRA (fiscalisation, SI 104 of 2010 and SI 148 of 2016, as cited by ZIMRA). Mhizha's PDFs are not fiscal tax invoices; a VAT-registered Business would still need its fiscal device. ([ZIMRA, "Overview of fiscalisation"](https://www.zimra.co.zw/news/2220-an-overview-of-fiscalisation))

Not verified: the full text of VAT Act sections 20 and 21 (zimlii.org refused automated fetches). ZIMRA's own summary above is the source used.

### 2. Zimbabwe: who binds a company or PBC (Act No. 4 of 2019, [Chapter 24:31])

Read from the Act's text ([Veritas copy](https://veritaszim.net/sites/veritas_d/files/Companies%20%26%20Other%20Business%20Entities%20Act%20Cap%2024%2C31.pdf)):

- **s 33 Form of contracts:** a contract that would need writing and signing between private persons "may be made on behalf of the entity in writing and signed by any person acting under its authority, expressed or implied"; one that could be verbal may be made verbally by such a person.
- **s 35(1) Execution of documents:** "documents to be executed by a registered business entity shall be validly executed if signed by any person acting under its authority, express or implied." A seal is only needed for certain foreign-country authorisations (s 35(2)).
- **s 28 Use of names:** the entity's name must appear legibly on all "business papers", which expressly include any "delivery note, invoice, receipt". A person who issues business paper without the name commits an offence and can be personally liable for the resulting debt.
- **s 30 Directors' or members' names:** every "business letter", which **includes a quotation or order form** but **not an invoice, statement or delivery note**, must state the names (or initials and surname) of every director (company) or member (PBC). Whoever issues a non-complying one can be personally liable for debts that follow.

So for a registered company or PBC, a Quotation needs the directors' or members' names; an Invoice or Receipt needs the entity's name. Neither needs the preparer's name or a signature. A sole trader is not a registered business entity and is personally the party anyway.

### 3. Zimbabwe: electronic signatures

No enacted Zimbabwean electronic transactions or electronic signature statute was found. A draft Electronic Transactions and Electronic Commerce Bill dates from 2013 and was discussed in 2015-16 ([MISA copy of the draft](https://zimbabwe.misa.org/wp-content/uploads/2016/09/ZImbabwes-draft-Electronic-Transactions-Electronic-Commerce-Bill.pdf)); Cabinet later approved its principles ([Herald](https://www.heraldonline.co.zw/new-gvt-adopts-ict-legal-framework/)). A 2026 US trade guide still lists electronic signatures as a gap ([trade.gov](https://www.trade.gov/country-commercial-guides/zimbabwe-ecommerce)). Status is uncertain; treat it as open.

Practical effect: since none of Mhizha's Documents legally needs a signature, an image of a drawn signature on a PDF is enough as evidence of who stood behind it. Nothing in Mhizha should claim a "secure" or "advanced" electronic signature.

### 4. Elsewhere: the same pattern

- **South Africa**, VAT Act 89 of 1991 s 20(4): full tax invoice particulars are the supplier's and recipient's details, serial number, date, description, quantity and value/tax. No signature. ([acts.co.za](https://www.acts.co.za/value-added-tax-act-1991/20__tax_invoices))
- **United Kingdom**, HMRC VAT Notice 700/21 s 4.1: full VAT invoice details are the supplier's name, address and VAT number, plus the supply details. No signature or individual's name. ([gov.uk](https://www.gov.uk/guidance/record-keeping-for-vat-notice-70021))

### 5. Common practice in small trade businesses (custom, not law)

These are widespread conventions in small construction and trade firms in Zimbabwe and the region, not legal rules:

- **Quotation:** "Prepared by" with the person's name and phone, often a signature. Larger buyers (schools, NGOs, government) compare quotes and like a named, signed quote; a company stamp is often asked for, but it has no legal force under the Act (s 35).
- **Invoice:** a contact name and an "Authorised signature" line are usual; the signature is a courtesy that helps the buyer's clerk get it approved.
- **Receipt:** "Received by" with a name or signature is the strongest custom: it is the Customer's proof that money was handed to someone the Business stands behind.
- **Refund:** "Paid by" (the Business's person) and, in larger firms, the Customer signs "Received by". Refunds are where owners most often insist on approving.
- **Credit note, Write-off, Cancellation:** internal decisions. In firms with staff, the owner approves them because each reduces what is owed (separation of duties: the one who takes money should not be the one who writes it off). On paper they show who authorised them and why.

## Mhizha today (code read on build/v1)

- One signature per Business: `BusinessDetails.signatureFileId` in `src/setup/store.ts`, drawn once on `SignaturePad` and kept as SVG (`src/setup/signature.ts`).
- The PDF prints the image above a role label (`signature()` in `src/pdf/invoice.ts`; `src/pdf/receipt.ts`):

| Action | Printed Document | Label printed today | Carries the person? |
|---|---|---|---|
| Issue Quotation | Quotation PDF | "Prepared by" | Yes: signature; name/phone fit here |
| Issue Invoice | Invoice PDF | "Authorised signature" | Yes |
| Issue Receipt | Receipt PDF | "Received by" | Yes |
| Receipt for applied Deposit/Credit | Receipt PDF | "Issued by" | Yes |
| Issue Refund | Refund PDF | "Paid by" | Yes |
| Credit (money held) | none of its own; shows on Receipt/Refund | n/a | Only through the Receipt or Refund |
| Write-off | none; stored with a reason | n/a | Could record who authorised it (not printed) |
| Cancel | CANCELLED copy of the Document, reason stored | the original's label | Could record who cancelled it |

No document prints the person's name today; only the drawn image and the label.

## Sole operator versus a clerk

- **Sole operator (Mhizha's default):** one person prepares, authorises and signs. Every printed Document can carry the one signature and the contact line "Contact: name · phone" (decided in issue 03). Separate "Prepared by" and "Authorised by" lines would show the same name twice; one line is enough.
- **Clerk prepares, owner signs:** the usual split is "Prepared by: clerk" and "Authorised by: owner" on Quotations and Invoices; "Received by: the person who took the money" on Receipts; owner approval on Refunds, Write-offs and Cancellations. Legally the clerk's signature binds the Business if the clerk has the owner's authority, express or implied (Act s 33, s 35); the owner's signature is the safer proof of it.
- Mhizha is one phone and one User, so a clerk would use the owner's phone, and the drawn signature belongs to the Business, not the person tapping. If a second person is ever supported, the signature and name should belong to a person, and Refund, Write-off and Cancel should record who authorised them.

## Points for the grilling ("The person's role in the app")

1. Should the signature label carry the User's name (e.g. "Prepared by Tendai Moyo") rather than only the image?
2. Should a registered company or PBC be able to list its directors or members on Quotations (s 30)?
3. Should Write-off and Cancel record "authorised by" now, ahead of any second person?
4. Should the Receipt keep "Received by" as the person's line, given it is the Customer's proof of handing over money?

## Sources

- ZIMRA, Fiscal tax invoice: https://www.zimra.co.zw/news/2240-fiscal-tax-invoice
- ZIMRA, Mechanics of VAT: https://www.zimra.co.zw/domestic-taxes/vat/mechanics-of-vat
- ZIMRA, Overview of fiscalisation: https://www.zimra.co.zw/news/2220-an-overview-of-fiscalisation
- Companies and Other Business Entities Act [Chapter 24:31], ss 28, 30, 33, 35: https://veritaszim.net/sites/veritas_d/files/Companies%20%26%20Other%20Business%20Entities%20Act%20Cap%2024%2C31.pdf
- Draft Electronic Transactions and Electronic Commerce Bill: https://zimbabwe.misa.org/wp-content/uploads/2016/09/ZImbabwes-draft-Electronic-Transactions-Electronic-Commerce-Bill.pdf
- Herald, Cabinet adopts ICT legal framework: https://www.heraldonline.co.zw/new-gvt-adopts-ict-legal-framework/
- US trade.gov, Zimbabwe eCommerce: https://www.trade.gov/country-commercial-guides/zimbabwe-ecommerce
- South Africa VAT Act s 20: https://www.acts.co.za/value-added-tax-act-1991/20__tax_invoices
- HMRC VAT Notice 700/21: https://www.gov.uk/guidance/record-keeping-for-vat-notice-70021
