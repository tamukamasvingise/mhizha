# The person's role in the app

Label: wayfinder:grilling
Type: grilling
Status: resolved
Blocked by: 03, 11

## Question

Given the research in "Who signs and authorises: the person behind the Business", what does the person's profile (Settings › You) hold and do? Which Documents and actions carry the person's name, title or signature, where the signature now lives (it is stored with the Business today), and what this pass leaves for later (for example several people on one phone). Stays within the destination: only what the short forms need to store and show.

## Answer

Decided with the owner, 2026-12-05.

1. **Settings › You** holds the User's name, phone and signature (all required) and a position (optional). The position is free text with no suggested names: each organisation names its own. The User is taken to be the owner or someone with the owner's authority.
2. **The signature belongs to the User, not the Business.** It moves from the Business details to the User's own record and shows under Settings › You. This is the one data-model change: the person's stored name, phone, position and signature.
3. **When each is asked.** "Your name and number" at first open needs both, and they stand in as the Business's name and phone until "Set up your business" is saved. The signature is not asked at first open: the first time the User Issues any Document, Mhizha asks them to draw it, then issues. Nothing is issued without it, so a Document never shows an empty signature line.
4. **On Documents** every signature section shows the signature, the User's name and the position (left out when empty) under its label: Quotation "Prepared by", Invoice "Authorised signature", Receipt "Received by" (also "Issued by" on a Receipt for an applied Deposit or Credit), Refund "Paid by". The User's phone is not printed there; the Business phone in the header covers it. The "Contact: name · phone" line from "The quick start screen" is dropped. An Issued Document keeps the name and signature it was issued with: its PDF is made once and kept (src/pdf/files.ts).
5. **Left out of this pass:** directors' or members' names on Quotations (COBE Act s 30; a new feature); recording who authorised a Write-off or Cancel; several people on one phone; upgrading or restoring data made before this pass (this is the first release, so no one holds such data except in testing).

"The quick start screen" is corrected to match: the phone is required and the Contact line is gone.
