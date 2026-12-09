// Lines the words test lets run past the limits in DESIGN-SYSTEM.md ("Words").
// A line is matched by its exact text, with each value written ${…}.

/** Loss warnings: lines that stop records or money being lost, Issue confirm lines included. At most 20 words, always on screen. */
export const lossWarnings: readonly string[] = [
  // backup/screens/BackupScreen.tsx
  'New backups use the new password. Older backups still open with the old one, so keep it too.',
  // corrections/screens/CorrectionParts.tsx
  'It stays in your records marked Cancelled, dated today, and its number is never used again.',
  '${…} is closed as never going to be paid. It shows as Closed, and you can undo this.',
  '${…} is owed again, dated today. Undo it before you record money they pay.',
  // documents/screens/QuotationScreen.tsx
  'For a Quotation issued by mistake. It stays in your records marked Cancelled, and its number is never used again.',
  // payments/screens/RefundScreen.tsx
  "Issuing makes Refund ${…}. It can't be changed; a mistake is put right by cancelling it.",
];

/**
 * TODO ticket 10 (Shortened lines and Help): today's long lines. Each is
 * shortened as in .scratch/mhizha-ux/copy-table.md, removed with its screen,
 * or, if it is a loss warning within 20 words, moved to `lossWarnings`.
 * This list ends empty.
 */
export const toShortenInTicket10: readonly string[] = [
  // backup/screens/BackupScreen.tsx
  'Makes one file with all your records, PDFs and logo, locked with your backup password. Save it to Google Drive, WhatsApp or email. Mhizha keeps no copy.',
  'You only need the newest backup. You can delete older ones from Drive or WhatsApp.',
  // backup/screens/RestoreScreen.tsx
  'Restoring replaces everything on this phone with the records in the backup. Mhizha keeps a copy of the records here now first.',
  'Pick the backup file. Its name starts with "Mhizha backup". It may be in Google Drive, WhatsApp or Downloads.',
  'Enter the last number of each type you issued, so no number is used twice. Leave it blank if you issued none. You can enter those Documents again later.',
  // corrections/screens/CorrectionParts.tsx
  'It stays in your records marked Cancelled, dated today. A Draft copy opens for you to put right and issue under a new number.',
  // documents/screens/InvoiceSteps.tsx
  'Pick the Customer named on their copy of ${…}. It is saved as a Draft as you go.',
  'Pick the Customer. The ${…} is saved as a Draft as you go.',
  'Copied from the Quotation. Change the lines if the work changed, or keep only the part you are invoicing now.',
  "Type the lines as they are on the Customer's copy. If no copy survives, tap Details lost and enter the real total.",
  'Add lines from your Price list or type them. Prices can be changed for this ${…} only.',
  'Once issued, the Quotation gets its number and can no longer be changed. To change it later, make a Revision.',
  'Once issued, the Invoice gets its number and can no longer be changed.',
  'No Jobs yet for ${…}. Tap New Job to add the work this ${…} is for.',
  'If ${…} was made from a Quotation, pick it. Its Job and lines are copied, and its Deposit is applied again.',
  'Your Price list is empty. Add items in Settings, Price list, or type a line here.',
  'No copy survives, but you know the Customer and the total. The lines become one line, "Details lost after a restore", at that total, so balances stay right.',
  "This Invoice's share of the ${…} Discount on ${…}. ${…} of it is left.",
  "The share is worked out from this Invoice's Subtotal; the last Invoice takes what is left.",
  'It keeps the number it was first issued under, and its PDF says it was re-entered after a restore.',
  "The date on the Customer's copy, from ${…} to ${…}",
  'No lines yet. Tap Change lines to add what you are ${…} for.',
  'Printed in the Terms, for example half the Total',
  "The Customer's own order number, printed on the Invoice",
  '${…} Deposit is held on ${…}. Up to the Invoice Total is applied; the rest waits for the next Invoice.',
  '${…} has ${…} Credit with you. Apply it only if they agree; a "Credit applied" Receipt is issued. Enter 0 to apply none.',
  "The REC number in \"Deposit applied (REC-…)\" on the Customer's copy of ${…}",
  "The REC number in \"Credit applied (REC-…)\" on the Customer's copy of ${…}",
  '${…} for ${…}, ${…}, valid until ${…}. Nobody owes anything until you invoice it. It can no longer be changed or deleted; its PDF is made once, ready to share.',
  '${…} will owe you ${…}. The Invoice is ${…}, and can no longer be changed or deleted. Its PDF is made once, ready to share.',
  '${…} of the Deposit is applied, with a "Deposit applied" Receipt, leaving ${…} to pay.${…}',
  "${…} of ${…}'s Credit is applied, with a \"Credit applied\" Receipt. No new money is received.",
  // documents/screens/PreviewScreen.tsx
  "${…}, marked DRAFT. A Draft can't be shared. Issue it to share the PDF.",
  'The preview could not be made. Go back and try again; if it keeps happening, send a problem report from Settings.',
  // documents/screens/QuotationScreen.tsx
  'You can still mark it Accepted, or make a Revision with new prices.',
  '${…} goes back to waiting for an answer. Nothing is invoiced from it yet.',
  "It stays the Customer's money, held for them. You can apply it to another Invoice or refund it.",
  'An Invoice comes from an Accepted Quotation. Mark it Accepted, then the Draft Invoice opens.',
  'It stays in your records, and can still be marked Accepted if the Customer changes their mind.',
  // documents/screens/Tabs.tsx
  'Nothing needs you now. Follow-ups due, overdue Invoices and Quotations waiting for an answer show here.',
  // money/screens/MoneyTab.tsx
  'After Refunds. “Deposit applied” and “Credit applied” Receipts are not new money and are left out.',
  "Deposits and Credit are your Customers' money until used. They are not counted as earned.",
  'A Business may have to register for VAT once its sales pass US$25,000 in 12 months. Mhizha warns you at US$20,000 and above US$25,000. It cannot see sales you expect, so ask ZIMRA or an accountant.${…}',
  // opening/screens/OpeningParts.tsx
  'From your old records: money a customer owed you, or you held for them, on your Start date, ${…}.',
  'You can add their phone and address later, from the Customer.',
  'For example "Deposit for the roof". It shows on the Customer.',
  'If you make the Quotation for this money again in Mhizha and it is Accepted, this Credit can become its Deposit here.',
  'For example "Business closed down". It shows as Closed, and can be undone.',
  'If it was wrong, cancel it and add it again. A debt that will never be paid is written off instead.',
  // payments/screens/CreditParts.tsx
  'It is their money. Apply it to this Invoice only if they agree.',
  'At most ${…}. A "Credit applied" Receipt is issued; no new money is received.',
  'Money you hold is theirs until it is used. It is never taken off what they owe without you saying so.',
  "${…} of ${…}'s Credit goes on their open Invoices, oldest first, with a \"Credit applied\" Receipt for each. No new money is received.",
  // payments/screens/PaymentMethodsScreen.tsx
  'Switch off the ways you are never paid, so Record Payment shows only the others. Old Receipts keep theirs.',
  // payments/screens/PaymentScreen.tsx
  "Type it as it is on the Customer's copy. It keeps its number, and its PDF says it was re-entered after a restore.",
  '${…} owes nothing now and has no Accepted Quotation. The whole Payment is kept as Credit for them, and suggested when you next invoice them.',
  'The day it was issued, or an earlier day',
  'A Deposit is held for the Customer and applied when you issue an Invoice from the Quotation.',
  'It is kept as Credit for ${…}, and suggested when you next invoice them. Or lower the amount, tick another item, or change an amount.',
  'One Receipt for each Invoice or Deposit instead of one for all',
  '${…} The rest of the Payment goes on the other ticked items.',
  "${…}'s money, held for them and suggested when you next invoice them",
  "Saving issues ${…}. A Receipt can't be changed; a mistake is put right by cancelling it.",
  "This Customer holds no Credit now, so ${…} can't be entered again as Credit applied. Enter first the Receipt the Credit came in on.",
  "This Customer owes nothing on an Invoice now, so ${…} can't be entered again as Credit applied. Enter first the Invoice it applied Credit to.",
  'No new money was received: it applied some of the ${…} Credit held for this Customer to an Invoice.',
  // payments/screens/RefundScreen.tsx
  'You hold no Deposit or Credit for anyone, so no Refund can be entered. Enter the Receipts it paid back first, or mark the number as lost.',
  'You hold no Deposit or Credit for ${…}, so there is nothing to pay back.',
  "The date on the Customer's copy, from ${…} to ${…}. Its PDF says it was re-entered after a restore.",
  'Printed on the Refund, for example “Job dropped before work started”',
  // people/screens/CustomerForm.tsx
  'Where the work is done, for example "House". It takes the address above. Add more Sites later.',
  // people/screens/CustomerScreen.tsx
  'Due now. Mark it done once you have been in touch.',
  'Your phone reminds you at 8 in the morning that day.',
  'Pick a day to get back to this Customer. Your phone reminds you that morning.',
  'No Jobs yet. A Job is one piece of work at one Site. Tap Add Job.',
  'Archived Customers are hidden from lists and pickers. Nothing about them is deleted.',
  // people/screens/CustomersTab.tsx
  'Every Customer is archived. Tap Show archived to see them, or New to add one.',
  // people/screens/JobScreen.tsx
  'The Job stays in your records, marked Dropped. You can open it again later.',
  'Keep it for an Invoice from the Quotation, or move it to Credit for the Customer.',
  // prices/PriceListScreen.tsx
  'Saved items fill in Document lines. Prices can still be changed on each Document. Not stock.',
  // review/screens/ReviewScreen.tsx
  'A Lost number stays used and carries no money. If a copy turns up, enter it again.',
  '${…} to ${…}. Answer what you can now; the rest waits, and nothing is locked.',
  'Account for every number issued after your last Backup: enter each again from the copy the Customer has, or mark it lost.',
  'Enter each again on the day it was first issued, from the copy the Customer has. Invoices first, then Receipts.',
  'The number stays used and shows as Lost. It carries no money. If a copy turns up, you can still enter it again.',
  // setup/forms.tsx
  'A short line above your name, if you trade under another name.',
  'One line at the foot of your Documents, such as Plumbing, tiling and building.',
  'This colour is too pale for small text, so small text on your Documents uses a darker shade, ${…}.',
  'A large, very light copy of your logo on each Document.',
  'The service and number, such as EcoCash 077 123 4567.',
  // setup/SettingsPages.tsx
  "Your phone has no screen lock. Set one in your phone's settings to use this.",
  'These go on every Quotation, Invoice and Receipt. A change shows on Documents you make from today; Documents already Issued keep what they had.',
  'Mhizha asks you to look over your records at the end of each period.',
  'Money customers owed you, or you held for them, on your Start date, from your old records. They are always dated on your Start date. You can also add them from the Customer.',
  "Your sales in each of the 12 months before your Start date. Mhizha uses them only to warn you as you near the VAT limit. Leave a month empty if you don't know.",
  // setup/SetupWizard.tsx
  'Printed on your Invoices so customers know where to pay. Leave empty what you do not use.',
  'Optional. Draw it once and it goes on your Documents. You can skip this.',
  'If you already number your Documents, carry on from your last numbers. A number locks once you issue the first Document of that kind.',
  'The day you start keeping your records in Mhizha. Today, or an earlier day. What customers owed you on this day are your opening balances.',
  'On your Start date, did any customer owe you money, or had you taken money from one for work not yet done? Add each one from your old records. You can skip this, and add them later from the Customer.',
  "Optional. Your sales in each of the 12 months before your Start date. Mhizha uses them only to warn you as you near the VAT limit. Leave a month empty if you don't know.",
  "So someone holding your phone cannot open your customers and money. Mhizha uses your phone's own lock: fingerprint, face, PIN, pattern or password. You can change this in Settings.",
  // shell/ProblemReport.tsx
  'It holds no Customer details: only versions, logs, check results and record counts. Read it below, then share it with whoever helps you with Mhizha.',
  // shell/Shell.tsx
  'How to make Quotations and Invoices, take Payments, back up and restore',
  'A text file of logs and checks, with no Customer details. You see it before you share it.',
  // updates/UpdateParts.tsx
  '! Could not reach the Mhizha site. Check your internet and try again.',
  'When Mhizha opens with internet. Nothing about you or your records is sent.',
];
