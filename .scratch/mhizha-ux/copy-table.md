# Shortened lines and Help topics: the table for review

Draft for the ticket "Shortened lines and Help topics" (2026-12-05). It applies the rules in "Copy rules and instruction text": leads at most 12 words, hints at most 8 and only for an example, format or limit, messages at most 12, loss warnings at most 20 and always on screen. A `${…}` value counts as one word. Lines already settled in other tickets (the quick start screens, the eight setup leads, "More details", the phone tags) are not repeated except where a screen needs them placed.

Kinds: **L** lead, **H** hint or row subtitle, **M** message (empty state, error, toast, sheet body), **W** loss warning.

## 1. Settings pages (the setup wizard goes)

The eight setup leads from "Copy rules and instruction text" become the leads of their Settings pages. The wizard's own leads (src/setup/SetupWizard.tsx:33-46) and Start.tsx:83 are removed with the wizard.

| Where | Kind | Now | New | Words |
|---|---|---|---|---|
| Your business, contact page (SetupWizard:33) | L | Printed under your name on your Documents. Fill in what you use. | Printed under your name on your Documents. | 7 |
| Your business, all pages (SettingsPages:180) | L | These go on every Quotation, Invoice and Receipt. A change shows on Documents you make from today; Documents already Issued keep what they had. | Printed on your Documents. Issued Documents keep what they had. | 10 |
| Document numbers, each number (SettingsPages:181) | H | A number locks once you issue the first Document of that kind. | Fixed once you issue the first one. | 7 |
| Accounting period (SettingsPages:183) | L | Mhizha asks you to look over your records at the end of each period. | You review your records at the end of each period. | 10 |
| Accounting period, start month (forms:487) | H | Most people keep January. A change starts from the next period. | A change starts from the next period. | 7 |
| Trading as (forms:177) | H | A short line above your name, if you trade under another name. | Printed above your business name. | 5 |
| Footer line (forms:183) | H | One line at the foot of your Documents, such as Plumbing, tiling and building. | For example "Plumbing, tiling and building" | 5 |
| Pale colour (forms:315) | M | This colour is too pale for small text, so small text on your Documents uses a darker shade, ${textColour}. | Too pale for small text, so small text uses ${textColour}. | 10 |
| Watermark (forms:327) | H | A large, very light copy of your logo on each Document. | Your logo, faint, behind each page. | 6 |
| Payment details, mobile money (forms:353) | H | The service and number, such as EcoCash 077 123 4567. | For example "EcoCash 077 123 4567" | 5 |
| Payment methods (PaymentMethodsScreen:32) | L | Switch off the ways you are never paid, so Record Payment shows only the others. Old Receipts keep theirs. | Switch off the ways you're never paid. Old Receipts keep theirs. | 11 |
| Price list, empty (PriceListScreen:84) | M | Save the work and materials you charge for often, like labour per day or a bag of cement. They fill in Document lines. | Save what you charge for often, like a day's labour or cement. | 12 |
| App lock, not confirmed (SetupWizard:120, now the quick start) | M | Your phone's lock was not confirmed, so Mhizha is not locked. Try again, or tap Not now. | Your phone's lock was not confirmed. Try again, or tap Not now. | 12 |
| Updates, Check once a day (UpdateParts:126) | H | When Mhizha opens with internet. Nothing about you or your records is sent. | Nothing about you or your records is sent. | 8 |
| Updates, cannot reach (UpdateParts:109) | M | ! Could not reach the Mhizha site. Check your internet and try again. | ! Could not reach the Mhizha site. Check your internet. | 9 |
| Help row (Shell:358) | H | How to make Quotations and Invoices, take Payments, back up and restore | Quotations, Invoices, Payments, Backup and Restore | 6 |
| Problem report row (Shell:365) | H | A text file of logs and checks, with no Customer details. You see it before you share it. | Logs and checks, no Customer details. You read it first. | 10 |
| Problem report (ProblemReport:33) | L | It holds no Customer details: only versions, logs, check results and record counts. Read it below, then share it with whoever helps you with Mhizha. | No Customer details inside. Read it, then share it with your helper. | 12 |
| Something went wrong (Problem:21) | M | Restart Mhizha to carry on. If this keeps happening, send a problem report. | Restart Mhizha. If this keeps happening, send a problem report. | 10 |

## 2. Customers, Sites and Jobs

| Where | Kind | Now | New | Words |
|---|---|---|---|---|
| Contacts refused (CustomerForm:41) | M | Mhizha may not read your contacts. Type the details instead, or allow it in the phone settings. | Contacts are blocked. Allow them in phone settings, or type the details. | 12 |
| First Site name, now in More details (CustomerForm:121) | H | Where the work is done, for example "House". It takes the address above. Add more Sites later. | For example "House". Uses the address above. | 7 |
| Customers, empty (CustomersTab:27) | M | Add the people and organisations you make Quotations and Invoices for. You can call or WhatsApp them from here. | Add the people and organisations you send Quotations and Invoices. | 10 |
| Customers, all archived (CustomersTab:68) | M | Every Customer is archived. Tap Show archived to see them, or New to add one. | Every Customer is archived. Tap Show archived to see them. | 9 |
| Follow-up, no date (CustomerScreen:153) | H | Pick a day to get back to this Customer. Your phone reminds you that morning. | Your phone reminds you that morning. | 6 |
| Jobs, empty (CustomerScreen:181) | M | No Jobs yet. A Job is one piece of work at one Site. Tap Add Job. | No Jobs yet. A Job is one piece of work at one Site. | 12 |
| Archive Customer (CustomerScreen:273) | H | Archived Customers are hidden from lists and pickers. Nothing about them is deleted. | Hidden from lists. Nothing is deleted. | 6 |
| Drop Job (JobScreen:121) | M | The Job stays in your records, marked Dropped. You can open it again later. | It stays in your records, marked Dropped. You can reopen it. | 11 |
| Close Job with a Deposit (JobScreen:172) | M | Keep it for an Invoice from the Quotation, or move it to Credit for the Customer. | Keep it for the Invoice, or move it to the Customer's Credit. | 12 |

## 3. Quotations and Invoices

| Where | Kind | Now | New | Words |
|---|---|---|---|---|
| Customer step (InvoiceSteps:79) | L | Pick the Customer. The ${name} is saved as a Draft as you go. | (none: the title says it) | 0 |
| Customer step, entered again (InvoiceSteps:78) | L | Pick the Customer named on their copy of ${printed}. It is saved as a Draft as you go. | Pick the Customer named on their copy of ${printed}. | 9 |
| Job step, no Jobs (InvoiceSteps:241) | M | No Jobs yet for ${customer}. Tap New Job to add the work this ${name} is for. | (gone: the step opens on "What is the work?") | 0 |
| Job step, entered again (InvoiceSteps:248) | H | If ${printed} was made from a Quotation, pick it. Its Job and lines are copied, and its Deposit is applied again. | If ${printed} came from a Quotation, pick it. | 8 |
| Lines, from a Quotation (InvoiceSteps:90) | L | Copied from the Quotation. Change the lines if the work changed, or keep only the part you are invoicing now. | Copied from the Quotation. Change them to match the work done. | 11 |
| Lines, entered again (InvoiceSteps:92) | L | Type the lines as they are on the Customer's copy. If no copy survives, tap Details lost and enter the real total. | Type the lines from the Customer's copy, or tap Details lost. | 11 |
| Lines (InvoiceSteps:93) | L | Add lines from your Price list or type them. Prices can be changed for this ${name} only. | Pick from your Price list, or type your own. | 9 |
| Line sheet, Unit price of a Price list item | H | (new, from the line above) | Changes this ${name} only | 4 |
| Price list empty (InvoiceSteps:360) | M | Your Price list is empty. Add items in Settings, Price list, or type a line here. | No Price list items yet. Type a line, or add them in Settings. | 12 |
| Details lost (InvoiceSteps:407) | W | No copy survives, but you know the Customer and the total. The lines become one line, "Details lost after a restore", at that total, so balances stay right. | No copy survives? Enter the real total. It becomes one line, "Details lost after a restore". | 16 |
| Check and issue, Quotation (InvoiceSteps:100) | L | Once issued, the Quotation gets its number and can no longer be changed. To change it later, make a Revision. | Once issued it can't be changed. Make a Revision instead. | 10 |
| Check and issue, Invoice (InvoiceSteps:101) | L | Once issued, the Invoice gets its number and can no longer be changed. | Once issued, an Invoice can't be changed. | 7 |
| Discount share (InvoiceSteps:588) | H | This Invoice's share of the ${discount} Discount on ${number}. ${left} of it is left. | ${left} of the ${discount} Discount on ${number} is left. | 8 |
| Discount share, how (InvoiceSteps:599) | H | The share is worked out from this Invoice's Subtotal; the last Invoice takes what is left. | (cut: "How this works" opens Discount share) | 0 |
| Over the Quotation (InvoiceSteps:619) | M | This Invoice and earlier ones come to ${over} more than ${number}. You can still issue it. | ${over} more than ${number} with earlier Invoices. You can still issue it. | 12 |
| Entered again notice (InvoiceSteps:762) | M | It keeps the number it was first issued under, and its PDF says it was re-entered after a restore. | It keeps its number. Its PDF says it was entered again. | 11 |
| Date, entered again (InvoiceSteps:767, PaymentScreen:244, RefundScreen:169) | H | The date on the Customer's copy, from ${from} to ${to} (Refund adds: Its PDF says it was re-entered after a restore.) | The date on their copy, ${from} to ${to} | 8 |
| Deposit asked (InvoiceSteps:850) | H | Printed in the Terms, for example half the Total | For example "half the Total" | 5 |
| Order No. (InvoiceSteps:887) | H | The Customer's own order number, printed on the Invoice | The Customer's own order number | 5 |
| Deposit to apply (InvoiceSteps:898) | H | ${held} Deposit is held on ${number}. Up to the Invoice Total is applied; the rest waits for the next Invoice. | ${held} Deposit held on ${number}. + How this works | 5 |
| Credit to apply (InvoiceSteps:919) | H | ${customer} has ${held} Credit with you. Apply it only if they agree; a "Credit applied" Receipt is issued. Enter 0 to apply none. | ${customer} has ${held} Credit. Use it only if they agree. + How this works | 10 |
| Receipt numbers, entered again (InvoiceSteps:939, 953) | H | The REC number in "Deposit applied (REC-…)" on the Customer's copy of ${printed} | From "Deposit applied (REC-…)" on their copy (and "Credit applied") | 6 |
| Issue sheet, Quotation (InvoiceSteps:976) | W | ${total} for ${customer}, ${dated}, valid until ${date}. Nobody owes anything until you invoice it. It can no longer be changed or deleted; its PDF is made once, ready to share. | ${total} for ${customer}, valid until ${date}. It can't be changed or deleted after this. | 14 |
| Issue sheet, Invoice (InvoiceSteps:977) | W | ${customer} will owe you ${total}. The Invoice is ${dated}, and can no longer be changed or deleted. Its PDF is made once, ready to share. | ${customer} will owe you ${total} from ${dated}. It can't be changed or deleted after this. | 15 |
| Issue sheet, Credit used (InvoiceSteps:988) | M | ${amount} of ${customer}'s Credit is applied, with a "Credit applied" Receipt. No new money is received. | Uses ${amount} of ${customer}'s Credit. No new money comes in. | 10 |
| Preview (PreviewScreen:40) | M | ${pages}, marked DRAFT. A Draft can't be shared. Issue it to share the PDF. | ${pages}, marked DRAFT. Issue it to share the PDF. | 8 |
| Preview failed (PreviewScreen:41) | M | The preview could not be made. Go back and try again; if it keeps happening, send a problem report from Settings. | The preview could not be made. Try again, or send a problem report. | 12 |
| Share failed (DocumentScreen:236) | M | The PDF could not be shared. Try again; if it keeps happening, send a problem report from Settings. | The PDF could not be shared. Try again, or send a problem report. | 12 |
| Quotation, Deposit held row (QuotationScreen:67) | H | ${held}, applied when you issue an Invoice from it | ${held}, taken off its Invoice | 5 |
| Quotation expired (QuotationScreen:98) | M | You can still mark it Accepted, or make a Revision with new prices. | You can still mark it Accepted, or make a Revision. | 10 |
| Undo the answer (QuotationScreen:183) | M | ${number} goes back to waiting for an answer. Nothing is invoiced from it yet. | ${number} goes back to waiting for an answer. | 8 |
| Deposit moves to Credit (QuotationScreen:197) | M | It stays the Customer's money, held for them. You can apply it to another Invoice or refund it. | Still their money. Use it on another Invoice, or refund it. | 11 |
| Make an Invoice before Accepted (QuotationScreen:246) | M | An Invoice comes from an Accepted Quotation. Mark it Accepted, then the Draft Invoice opens. | Mark it Accepted first. Then the Draft Invoice opens. | 9 |
| Decline (QuotationScreen:265) | M | It stays in your records, and can still be marked Accepted if the Customer changes their mind. | It stays in your records and can still be Accepted later. | 11 |
| Cancel a Quotation (QuotationScreen:277) | W | For a Quotation issued by mistake. It stays in your records marked Cancelled, and its number is never used again. | For a Quotation issued by mistake. It stays marked Cancelled; its number is never used again. | 16 |
| Cancel and replace (CorrectionParts:124) | W | It stays in your records marked Cancelled, dated today. A Draft copy opens for you to put right and issue under a new number. | It stays marked Cancelled, dated today. A Draft copy opens to correct and issue. | 14 |
| Write-off (CorrectionParts:180) | W | ${amount} is closed as never going to be paid. It shows as Closed, and you can undo this. | ${amount} is closed as never to be paid. You can undo this. | 12 |

CorrectionParts:125 (16) and :217 (14) stay as they are: loss warnings within 20 words.

## 4. Payments, Credit and Refunds

| Where | Kind | Now | New | Words |
|---|---|---|---|---|
| Entered again notice (PaymentScreen:236) | M | Type it as it is on the Customer's copy. It keeps its number, and its PDF says it was re-entered after a restore. | Type it as on the Customer's copy. It keeps its number. | 11 |
| Nothing owed (PaymentScreen:275) | M | ${customer} owes nothing now and has no Accepted Quotation. The whole Payment is kept as Credit for them, and suggested when you next invoice them. | ${customer} owes nothing now. The whole Payment becomes their Credit. | 10 |
| Date received, entered again (PaymentScreen:291, RefundScreen:183) | H | The day it was issued, or an earlier day | Today or an earlier day | 5 |
| Deposit row (PaymentScreen:340) | H | A Deposit is held for the Customer and applied when you issue an Invoice from the Quotation. | Taken off the Invoice from this Quotation | 7 |
| Money left over (PaymentScreen:348) | M | It is kept as Credit for ${customer}, and suggested when you next invoice them. Or lower the amount, tick another item, or change an amount. | It becomes ${customer}'s Credit, unless you change the amounts. | 9 |
| Separate receipts, now in More details (PaymentScreen:355) | H | One Receipt for each Invoice or Deposit instead of one for all | One Receipt for each Invoice or Deposit | 7 |
| Amount from this Payment (PaymentScreen:459) | H | ${limit} The rest of the Payment goes on the other ticked items. | ${limit} | 3–8 |
| Entered again row (PaymentScreen:522) | H | Entered again, dated ${date}, the day it was first issued | Entered again, dated ${date} | 4 |
| Credit row (PaymentScreen:549) | H | ${customer}'s money, held for them and suggested when you next invoice them | ${customer}'s money, held for their next Invoice | 7 |
| Save sheet (PaymentScreen:561) | M | Saving issues ${receipts}. A Receipt can't be changed; a mistake is put right by cancelling it. | Saving issues ${receipts}. To correct one later, cancel it. | 9 |
| Entered again, no Credit (PaymentScreen:633) | M | This Customer holds no Credit now, so ${printed} can't be entered again as Credit applied. Enter first the Receipt the Credit came in on. | No Credit is held now. First enter the Receipt it came in on. | 12 |
| Entered again, nothing owed (PaymentScreen:634) | M | This Customer owes nothing on an Invoice now, so ${printed} can't be entered again as Credit applied. Enter first the Invoice it applied Credit to. | No Invoice is owed now. First enter the Invoice the Credit went on. | 12 |
| Credit applied Receipt (PaymentScreen:655) | M | No new money was received: it applied some of the ${held} Credit held for this Customer to an Invoice. | No new money: it used some of their ${held} Credit. | 9 |
| Use Credit (CreditParts:48) | L | It is their money. Apply it to this Invoice only if they agree. | Their money: use it only if they agree. | 8 |
| Use Credit, amount (CreditParts:53) | H | At most ${most}. A "Credit applied" Receipt is issued; no new money is received. | At most ${most}. + How this works | 3 |
| Use Credit on open Invoices (CreditParts:125) | M | ${amount} of ${customer}'s Credit goes on their open Invoices, oldest first, with a "Credit applied" Receipt for each. No new money is received. | Uses ${amount} of ${customer}'s Credit on their open Invoices, oldest first. | 11 |
| Refund, nothing held (RefundScreen:144) | M | You hold no Deposit or Credit for ${customer}, so there is nothing to pay back. | You hold no Deposit or Credit for ${customer}. | 8 |
| Refund reason (RefundScreen:201) | H | Printed on the Refund, for example "Job dropped before work started" | For example "Job dropped before work started" | 7 |
| Refund issue sheet (RefundScreen:209) | W | Issuing makes Refund ${number}. It can't be changed; a mistake is put right by cancelling it. | Issuing makes Refund ${number}. It can't be changed after this. | 9 |

## 5. Money, Opening balances and the Review

| Where | Kind | Now | New | Words |
|---|---|---|---|---|
| Money in (MoneyTab:97) | H | After Refunds. "Deposit applied" and "Credit applied" Receipts are not new money and are left out. | After Refunds, without Deposits or Credit used on Invoices. | 9 |
| Money held (MoneyTab:119) | H | Deposits and Credit are your Customers' money until used. They are not counted as earned. | Your Customers' money until used, so not counted as earned. | 10 |
| VAT total (MoneyTab:185) | M | This total leaves out your sales before your Start date, which were left blank. Enter them in Settings, Sales before your Start date. | Leaves out sales before your Start date. Add them in Settings, Records. | 12 |
| Opening balances list (OpeningParts:177) | L | From your old records: money a customer owed you, or you held for them, on your Start date, ${date}. | Money customers owed you, or you held for them, on ${date}. | 11 |
| Opening balance, what for (OpeningParts:236) | H | For example "Deposit for the roof". It shows on the Customer. | For example "Deposit for the roof" | 5 |
| Credit could become a Deposit (OpeningParts:338) | M | If you make the Quotation for this money again in Mhizha and it is Accepted, this Credit can become its Deposit here. | An Accepted Quotation for this work can take it as its Deposit. | 12 |
| Write-off reason (OpeningParts:355) | H | For example "Business closed down". It shows as Closed, and can be undone. | For example "Business closed down" | 4 |
| Cancel an Opening balance (OpeningParts:400) | M | If it was wrong, cancel it and add it again. A debt that will never be paid is written off instead. | If it was wrong, cancel it and add it again. | 10 |
| Review (ReviewScreen:34) | L | A few questions about your records. Answer them when it suits you; nothing waits for them. | Questions about your records. Answer them when it suits you. | 9 |
| Lost numbers (ReviewScreen:83) | H | A Lost number stays used and carries no money. If a copy turns up, enter it again. | Lost numbers stay used. Enter one again if a copy turns up. | 12 |
| First review (ReviewScreen:97) | M | Your first review is ready on ${date}, when your first Accounting period ends. | Your first review is ready on ${date}. | 7 |
| Period open (ReviewScreen:156) | L | ${start} to ${end}. Answer what you can now; the rest waits, and nothing is locked. | ${start} to ${end}. Answer what you can now; the rest waits. | 10 |
| After a restore (ReviewScreen:157) | L | Account for every number issued after your last Backup: enter each again from the copy the Customer has, or mark it lost. | Enter again, or mark lost, each number issued after your Backup. | 11 |
| Nothing left (ReviewScreen:165) | M | Nothing is left to answer for ${period}. New questions show here if your records change. | Nothing is left to answer for ${period}. | 7 |
| Numbers to enter (ReviewScreen:176) | H | Enter each again on the day it was first issued, from the copy the Customer has. Invoices first, then Receipts. | From the Customer's copy, Invoices first, then Receipts. + How this works | 8 |
| Mark as lost (ReviewScreen:252) | W | The number stays used and shows as Lost. It carries no money. If a copy turns up, you can still enter it again. | The number stays used, shows as Lost and carries no money. You can still enter it later. | 17 |

## 6. Backup and Restore (loss warnings stay)

| Where | Kind | Now | New | Words |
|---|---|---|---|---|
| Back up (BackupScreen:120) | W | Makes one file with all your records, PDFs and logo, locked with your backup password. Save it to Google Drive, WhatsApp or email. Mhizha keeps no copy. | One file of all your records, locked with your password. Mhizha keeps no copy. | 14 |
| Backup password (BackupScreen:130) | W | You need it to restore your records. It can't be recovered, so write it down and keep it somewhere safe. | You need it to restore. It can't be recovered, so write it down. | 13 |
| Backed up (BackupScreen:176) | H | You only need the newest backup. You can delete older ones from Drive or WhatsApp. | You only need the newest backup. | 6 |
| Password changed (BackupScreen:252) | M | ✓ Password changed. New backups use it; older backups still open with the old one. | ✓ Password changed. Older backups still open with the old one. | 10 |
| Change password (BackupScreen:271) | W | New backups use the new password. Older backups still open with the old one, so keep it too. | Older backups still open with the old password, so keep it too. | 12 |
| Restore (RestoreScreen:163) | W | Restoring replaces everything on this phone with the records in the backup. Mhizha keeps a copy of the records here now first. | This replaces everything on this phone. A copy of what's here is kept first. | 14 |
| Pick the file (RestoreScreen:194) | L | Pick the backup file. Its name starts with "Mhizha backup". It may be in Google Drive, WhatsApp or Downloads. | Its name starts with "Mhizha backup". Look in Drive, WhatsApp or Downloads. | 11 |
| Last numbers (RestoreScreen:283) | W | Enter the last number of each type you issued, so no number is used twice. Leave it blank if you issued none. You can enter those Documents again later. | Enter the last number of each type you issued, so none is used twice. Leave blank if none. | 18 |

## 7. New lines for the new flows

The quick start, the "Finish setting up" card, the "More details" row, the phone tags and the first-Invoice links are already worded in their tickets. These are the lines the new screens still need:

| Where | Kind | Line | Words |
|---|---|---|---|
| Settings › You | L | Your name and signature go on the Documents you issue. | 10 |
| Settings › You, Position | H | Printed under your signature | 4 |
| Set up your business | L | Your business name and phone, as customers know them. | 9 |
| Signature at the first Issue, sheet title | — | Draw your signature | 3 |
| Signature at the first Issue | L | It goes on every Document you issue. | 7 |
| Signature at the first Issue, button | — | Save and issue | 3 |
| Settings › Documents, "Quotations are valid for" | H | Days from the issue date | 5 |
| "How this works" link | — | How this works | 3 |

## 8. Help

Help keeps its two lists: **tutorials** (also the GitHub Pages site) and the rest of **help** (in the app only).

### Tutorials brought in line

- **New, first: Get started.**
  1. Type your name and phone number, then tap Next. They stand in as your business name and phone until you set up your business.
  2. If you used Mhizha before, tap Restore and pick your backup. Otherwise tap Skip.
  3. Choose whether to lock Mhizha with your phone's lock.
  4. On Home, the Finish setting up card lists what is left: your business, your profile, logo and colours, how customers pay you. Do each when it suits you, or tap Hide.
  5. To send your first Invoice, tap New, then Invoice. The first time you issue a Document, Mhizha asks you to draw your signature.
- **Make a Quotation.** Step 3 becomes "If the Customer has one open Job, it is picked for you. Otherwise pick one, or type what the work is." Step 5 becomes "Check the totals. Valid until, Deposit asked and Discount are under More details. Tap Issue; the first time, draw your signature."
- **Turn a Quotation into an Invoice.** Step 3 gains "Due date, Order No. and Discount are under More details."
- **Record a payment.** Step 3 becomes "If only one Invoice is owed, it is picked for you. Otherwise tick the Invoices it pays; the money fills the oldest first."
- **Make a Backup.** Step 1 becomes "Open Settings, This phone, and tap Back up."
- **Restore from a Backup.** Step 1 becomes "On a new phone, install Mhizha, type your name and number, then tap Restore. On a phone already set up, open Settings, This phone, and tap Restore." Steps 5 and 6 shrink to one line pointing to the new topic "Entering Documents again after a restore".

### New topics, opened by "How this works"

Each holds the explanation cut from its screen, so nothing is lost.

1. **Deposit and Credit** (Deposit to apply, Credit to apply, Use Credit, the Money tab)
   - A Deposit is money paid before the work, on an Accepted Quotation. It stays the Customer's money until you invoice the work.
   - When you issue an Invoice from that Quotation, the Deposit is taken off it, up to the Invoice Total. The rest waits for the next Invoice.
   - Credit is money you hold for a Customer that is tied to no Quotation: an overpayment, or the Deposit of a Quotation that was declined or cancelled.
   - Use Credit on an Invoice only if the Customer agrees. Mhizha issues a "Credit applied" Receipt; no new money comes in.
   - Deposits and Credit are not counted as earned until used on an Invoice. You can also pay them back with a Refund.
2. **Discount share** (Check and issue, Invoice from a Quotation)
   - A Discount on a Quotation is shared across the Invoices made from it.
   - Each Invoice takes a share worked out from its Subtotal. The last Invoice takes what is left.
   - You can change the share before you issue the Invoice.
3. **Entering Documents again after a restore** (the Review, Details lost, the Receipt numbers)
   - A Backup holds your records up to the day it was made. Documents you issued after that are not in it.
   - After a Restore, enter the last number of each type you issued, so no number is used twice. Each missing number shows in the Review.
   - Tap Enter again and type it from the Customer's copy. It keeps its number and the day it was first issued, and its PDF says it was entered again.
   - Enter Invoices first, then Receipts, so each Receipt finds what it paid. If an Invoice came from a Quotation, pick it: its Job and lines are copied and its Deposit is taken off again.
   - If no copy survives but you know the total, use Details lost: the lines become one line at the real total. If nothing is known, Mark as lost: the number stays used and carries no money.
4. **Opening balances** (Settings › Records, the Customer)
   - Opening balances are money from before your Start date: what a customer owed you, or money you held for work not yet done.
   - Add each one from your old records. They are dated on your Start date.
   - A customer's opening debt is paid like an Invoice when you record their Payment. Money you held becomes their Credit, or the Deposit on a new Quotation once it is Accepted.
   - If one was entered wrongly, cancel it and add it again. A debt that will never be paid is written off instead, and the Write-off can be undone.
5. **Start date** (Settings › Records)
   - The Start date is the day your records in Mhizha begin. It is the day you first opened Mhizha unless you change it.
   - Money owed or held on that day goes in as Opening balances.
   - You can change it until you issue your first Document or add an Opening balance. Then it is fixed.
6. **Sales before the Start date** (Settings › Records, the Money tab)
   - Your sales in each of the 12 months before your Start date.
   - Mhizha uses them only to warn you as your sales near the VAT registration limit. Leave a month empty if you don't know it.
   - Until they are entered, the VAT total on the Money tab leaves those months out.
