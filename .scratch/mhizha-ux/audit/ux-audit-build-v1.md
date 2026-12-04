# UX audit of build/v1 (2026-12-04)

Findings only, no decisions. Source: the code on build/v1 (edc69e7) and the review-ui report of the same day; judged against ui-standards (must, should) and DESIGN-SYSTEM.md. Counts are of the screens and fields as built: "tap" means a button press that moves on, not typing.

## 1. The common jobs

### First open to the first Invoice sent

| Part | Screens | Fields shown | Taps to move on (minimum) | Instruction words |
|---|---|---|---|---|
| Start | 1 | 0 | 1 (Start new) | 6 (title) |
| Setup wizard | 10, or 11 if the phone has a lock | about 42 (see §2) | 10–11 Next / Skip / Finish | about 220 (step leads) + hints |
| New Invoice: who | 1 (empty, so "Add a Customer") | 0 | 1 | 0 |
| Add a Customer | 1 | 13 (kind, name, phone, WhatsApp, email, 5 address, tax number, first Site, note) | 1 (Save Customer) | about 35 (hints) |
| New Invoice: job | 1 + New Job sheet | 2 (what is the work, Site) | 2 (New Job, Add Job) | 0 |
| New Invoice: lines | 1 + line sheet | 4 per line (description, quantity, unit, unit price) | 3 (Type a line, Add line, Next) | 16 (empty Price list) + hints |
| Check and issue | 1 + confirm sheet | 4 (due date, order no., discount, plus a Deposit/Credit field when held) | 2 (Issue, Issue in the sheet) | hints of 6–30 words |
| Share | Invoice screen | 0 | 1 (Share PDF) | 0 |

**Total, fastest path: about 18 screens or sheets, about 22 taps, and at least 60 fields seen before the first Invoice is shared.** Only 4 of those fields are needed to share a first Invoice: Business name, Customer name, one line (description and price), and the Job title.

### A new Customer

1 screen, 13 fields seen (12 marked optional), 1 tap. Only the name is required. The address alone is 5 fields, including Province and Country. "First Site" and "Note" show on every new Customer.

### Recording a Payment

From an Invoice: Record Payment → 1 screen with 4 fields (amount, date, how they paid, the ticked list) and the "Separate receipts" switch → Check Payment → Save. About 3 taps. Short already; the "What it pays, oldest first" list and its "Change amount" sheet show even when one Invoice is open.

### A Quotation to an Invoice

Quotation screen → Mark Accepted → the Draft Invoice opens on Check and issue → Issue → confirm. About 4 taps. Short already. The Quotation's Check step shows Valid until, Deposit asked and Lead time (2 of 3 optional) on every Quotation.

## 2. Setup wizard, step by step

| Step | Question | Fields | Required | Lead text (words) |
|---|---|---|---|---|
| business | What is your business called? | Business name, Trading as, What you do, Logo | name only | 9 |
| contact | How do customers reach you? | Phone, Second phone, Email, Street address, Address line 2, Suburb, City or town, Province, Country (filled with Zimbabwe), Tax number | none | 12 |
| look | How should your Documents look? | Brand colour (choice), Own colour, Font, Faint logo | none | 13 |
| payment | How do customers pay you? | Bank, Account name, Account number, Branch, Mobile money | none | 18 |
| signature | Do you want to sign your Documents? | signature pad | none | 14 |
| numbers | Where should your Document numbers start? | first number for each Document type (4) | none (filled with 1) | 24 |
| start | When do your records in Mhizha start? | Day, Month, Year | none (today) | 25 |
| period | How often do you want to review your records? | Review, Your year starts in | none | 12 + 4 |
| opening | Did customers owe you money on your Start date? | list + Add opening balance | none | 40 |
| presales | What were your sales before your Start date? | 12 month amounts | none | 34 |
| lock | Lock Mhizha with your phone's lock? | Yes / Not now | none | 29 |

Every step after the first can be left as it is. Only one field in the whole wizard (Business name) is checked as required; the email and the brand colour are checked only when filled in.

## 3. Optional information shown or forced

Shown, though not needed now:

1. Setup contact step: Second phone, Email, Address line 2, Province, Country, Tax number, all on one screen (src/setup/forms.tsx:233-254).
2. Setup look, payment, signature, numbers, period, opening and presales steps: each is a whole screen of optional choices, shown to everyone on first open.
3. Setup business step: Trading as, What you do and Logo, under the one required field.
4. Setup payment step: Account name, Account number and Branch are not marked optional, but nothing checks them; "Bank (optional)" above them is (forms.tsx:337-345).
5. Setup contact step: Street address, Suburb, City or town, Province and Country are not marked optional, though nothing requires them (forms.tsx:245-250).
6. Customer form: WhatsApp, Email, 5 address fields, Tax number, First Site and Note, all open on every new Customer (CustomerForm.tsx:107-125, common.tsx:60-64).
7. Address fields everywhere (Business, Customer, Site): Province and Country (common.tsx:63-64, forms.tsx:249-250).
8. Site form: Contact person and Their phone open on every Site (SiteForm.tsx:57-59).
9. Invoice line: Unit (optional) on every line (InvoiceSteps.tsx:474).
10. Check and issue: Order No. and Discount on every Invoice; Deposit asked and Lead time on every Quotation (InvoiceSteps.tsx:524-539, 851-889).
11. Payment: "Separate receipts" switch on every Payment, even with one item ticked (PaymentScreen.tsx:354).
12. Opening balance sheet: Old invoice number, Date of the old invoice, Note and Job (OpeningParts.tsx:213-243).

Forced: nothing beyond the Business name, but the wizard forces the user to *see* and pass 10–11 screens before Home, and Mhizha can issue nothing until setup is finished (documents/index.ts:775, payments/index.ts:361, refunds.ts:198 need the Business details).

## 4. Instruction text over 12 words

Setup (src/setup/SetupWizard.tsx:32-46):

- payment, 18: "Printed on your Invoices so customers know where to pay. Leave empty what you do not use."
- signature, 14: "Optional. Draw it once and it goes on your Documents. You can skip this."
- numbers, 24: "If you already number your Documents, carry on from your last numbers. A number locks once you issue the first Document of that kind."
- start, 25: "The day you start keeping your records in Mhizha. …"
- opening, 40: "On your Start date, did any customer owe you money, …"
- presales, 34: "Optional. Your sales in each of the 12 months … VAT limit …"
- lock, 29: "So someone holding your phone cannot open your customers and money. …"
- look, 13: "Your colour and font for your Documents. Mhizha itself stays the same."

Forms and screens:

- CustomerForm.tsx:121, 17: First Site hint.
- InvoiceSteps.tsx:360, 16: empty Price list. :407, 28: Details lost. :602, 16: Discount share. :591 and :900, :921, 20–35 each: Discount share, Deposit to apply, Credit to apply hints.
- PaymentScreen.tsx:236, 23: re-entered Receipt. :340, 17: Deposit hint. :459, 15+: Amount from this Payment hint.
- QuotationScreen.tsx:96 (13), :197 (18), :244 (15), :263 (17), :277 (20).
- CreditParts.tsx:48 (13), :118 (21).
- OpeningParts.tsx:338 (22), :349 (15), :391 (21).
- MoneyTab.tsx:97 (16), :119 (15).
- PaymentMethodsScreen.tsx:32 (19). PriceListScreen.tsx:88 (16). SettingsPages.tsx:147 (15).
- BackupScreen.tsx:120 (27), :130 (20), :176 (15), :271 (18). RestoreScreen.tsx:163 (22), :194 (19), :283 (29).
- ReviewScreen.tsx:83 (17), :176 (20). JobScreen.tsx:121 (14). CustomerScreen.tsx:273 (13).
- ProblemReport.tsx:33 (25). Shell.tsx:365 (18).

About 45 lines in all. The setup leads and the re-entry, Deposit and Credit hints are the longest; Backup and Restore text guards against losing records.

## 5. Steps that could be dropped or deferred

From first open (each has a working default or can be done later from Settings):

1. look (colour, font, faint logo): the default works.
2. payment: needed only when an Invoice should show where to pay.
3. signature: optional already.
4. numbers: filled with 1; matters only for someone carrying on old numbers.
5. start: today is the default.
6. period: the default works; it matters only at the first Review.
7. opening: already reachable later from the Customer.
8. presales: optional; matters only for the VAT warning.
9. lock: could be offered later, for example in Settings or after the first Document.
10. contact: Phone could move to the first screen; the rest is optional.

Inside forms:

11. Customer: everything but the name and one phone (see §3, item 6).
12. Site: the contact person.
13. Invoice line: Unit.
14. Check and issue: Order No., Discount, and on Quotations Deposit asked and Lead time.
15. New Invoice: the Job step could be skipped when the Customer has one open Job (today it still shows that one Job to tap).

## 6. Against ui-standards

- Should, "show the next action, hide the rest": optional fields open on every form break it (§3).
- Should, "onboarding uses the focused Shell": met (Start and wizard sit in the focused Shell).
- Should, "short sentences, the user's words": the setup leads over 12 words and the "Deposit/Credit applied" hints use Mhizha's own accounting words ("applied", "held", "re-entered") where a shorter line would do (§4).
- Should, "a visible label; a placeholder is only an example": met; but labels marked "(optional)" are mixed with unmarked optional fields (§3, items 4 and 5).
- Should, "at most one primary button per area" and other screen findings: in the review-ui report (.ui-skills/reviews/2026-12-04-build-v1/report.md), being fixed on build/ui-fixes.
- Must rules: nothing new found by this audit beyond the review-ui report.

## 7. Facts for later tickets

- Phones: one JSON list per Business and Customer with no type; Customer also has a WhatsApp column; Site has one contact phone. The Business form caps at 2 phones; the Customer form already hides extra phones behind "Add another phone".
- Address: Business has line1 and line2; Customer and Site have one "lines" field. All have suburb, city, province, country.
- Business details must exist before anything is issued; only the name is checked.
