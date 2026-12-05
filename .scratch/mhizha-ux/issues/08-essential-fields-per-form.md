# Essential fields per form

Label: wayfinder:grilling
Type: grilling
Status: resolved
Blocked by: 01, 05

## Question

For each form other than setup and addresses (Customer, Site, Job, Quotation and Invoice steps, Payment, Refund, Price list item, Opening balance, Backup and Restore), which fields are always shown, which go behind the more-details link, and which steps or sheets can be merged or dropped.

## Answer

Settled with the owner, 2026-12-05. Every form follows "The more-details pattern": what is open is required, everything behind "More details" is optional. Already settled elsewhere and not repeated here: address fields ("Address fields"), phones and the WhatsApp number ("Phone numbers and tags"), the Site form (Site name, Suburb and Town or city open; Street address, Building or complex, contact person and their phone behind More details), and the Issue confirm sheet, which stays ("The quick start screen", "Finishing setup later").

1. **Customer.** Open: "Fill in from phone contacts" (new Customers only), Name, Phone with "+ Add another number". Phone is now required. Behind More details: "This is a company or organisation" (a person unless ticked; it only changes the Name label), WhatsApp number, Email, Address, Tax number, First Site name, Note.
2. **Job step of a new Invoice or Quotation.** No Jobs yet: the step opens straight on "What is the work?". Exactly one open Job: it is chosen and the user goes straight to the lines; the Job shows on Check and issue, where it can be changed. Two or more: the list stays. The Job form, like the New Job sheet, asks "At which Site?" only when the Customer has more than one Site.
3. **Invoice line and Price list item.** Unit goes behind More details (on the line sheet, its second page). A line shows Description, Quantity (starts at 1) and Unit price; a Price list item shows Name and Unit price.
4. **Check and issue, Invoice.** Due date, Order No. and Discount go behind More details; an Invoice is due on its issue date unless changed. Deposit to apply, Credit to apply, the Discount share on an Invoice from a Quotation, and the Receipt numbers asked after a restore stay open, shown only when they apply.
5. **Check and issue, Quotation.** Valid until, Deposit asked, Lead time and Discount go behind More details. Valid until starts at the issue date plus the Business's own number of days, shown in the summary as for example "Valid 14 days", and changeable for that one Quotation.
6. **Quotation validity setting.** The User sets "Quotations are valid for" (days) under Settings › Documents, stored with the Business, starting at 30; it replaces today's fixed 30 days. Never asked at first open or on the "Finish setting up" card. One stored setting: allowed, because there is nowhere else to keep it.
7. **Recording a Payment.** Amount, Date received (today by default) and How they paid stay open. When only one Invoice or Deposit is owed, the "What it pays, oldest first" list gives way to one line, "Pays INV-0012", with Change. "Separate receipts" goes behind More details.
8. **Refund.** Every field stays open (each prints on the Refund). When only one Deposit or Credit is held it is chosen and the choice is hidden; Amount starts filled with all of what is held.
9. **Opening balance sheet.** Open: Customer (when added from Settings), What was it, Amount, and "What the money was for" when the User held the Customer's money. Old invoice number, Date of the old invoice, Note and Job go to the sheet's second page, More details.
10. **Backup and Restore.** No change to fields; every one is needed. Their long text is for "Copy rules and instruction text".
