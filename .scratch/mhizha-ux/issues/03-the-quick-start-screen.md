# The quick start screen

Label: wayfinder:grilling
Type: grilling
Status: resolved
Blocked by: 01

## Question

What exactly does a new user see from first open to Home: the welcome screen's words and buttons, and the one short setup screen's fields (Business name, one phone, anything else?). What is prefilled silently (Start date, Document numbers, Accounting period), and does Restore stay on the welcome screen?

## Answer

Settled with the owner, 2026-12-04.

**First open, in order:** Welcome → Your name and number → Restore from backup → App lock (only on a phone with a screen lock) → Home. No business questions at first open.

1. **Welcome.** "Welcome to Mhizha" above the title.
   - Title: "Less paperwork. More building."
   - Body: "Create Quotations, send Invoices, track Payments and manage Customers in one place. Spend less time on administration and more time getting the job done." (Capitals follow the glossary.)
   - One button: "Continue". Restore moves to its own screen (step 3).
2. **Your name and number.** WhatsApp-simple, not a copy of it. Two short fields: your name and a phone, both required (corrected by "The person's role in the app"), with the add-another control from "Phone numbers and tags". Button "Next". There is no account, no password and no SMS code: Mhizha has no server, and the details stay on the phone.
3. **Restore from backup.** The words "Restore from backup" over a new restore icon (a circular arrow, drawn in the app's icon style). Body: "Bring back your Customers, Documents and Payments from your backup." Buttons "Restore" and "Skip". Restoring replaces the name just typed, and re-entry works as today.
4. **App lock.** "Lock Mhizha?" / "Only you can open your customers and money." Buttons "Lock with my phone's lock" and "Not now". Skipped on a phone with no screen lock. It can be changed later in Settings.
5. **Home.**

**The person and the Business (hybrid):**
- At first open, the name and number typed also fill in the Business name and phone, so a first Invoice can go out at once.
- When "Set up your business" gives the Business its own name, the person's name and number stay separate, in Settings › You. That is one new stored name and phone for the person: allowed, because there would be nowhere else to keep them.
- ~~Documents show the person as a contact line under the Business ("Contact: name · phone").~~ Dropped by "The person's role in the app": the person shows only in each signature section (signature, name, position).
- The owner added that the person is the one who authorises and signs Documents, and is the contact person. What that means in practice is the subject of "Who signs and authorises: the person behind the Business" (research) and "The person's role in the app" (grilling).

**Silent defaults, changeable to fit the user's work:**
- Start date: today.
- Accounting period: the current default.
- Document numbers: 1.
- App lock: as chosen at step 4.

Changeable in Settings › Documents (first numbers) and Settings › Records (Start date, Accounting period). The first Issue of each Document type shows "Number: INV-1 · Change" on its confirm sheet. Accounting rule applied: the Start date can be changed until the first Document or Opening balance exists, and then it locks.

**Moved out of first open:**
- Opening balances: asked once, right after "Set up your business" is first saved ("Does anyone owe you money from before today?" Yes, add them / No), and reachable from the Customer and from Settings.
- Sales before the Start date: Settings only (they feed only the VAT warning).
- Logo, look, payment details, signature, address and the rest: on "Set up your business" / "Finish setting up"; see "Finishing setup later".

**Later, out of this pass:** a terms and conditions line on Welcome, which can be opened to read, with the button becoming "Agree and continue".
