# Ready for general release (the MVP backlog)

Status: ready-for-agent

## Problem Statement

v1.0.0 is released and every check passes. A review of 90 points, each checked against main at 73eedbf, found that 55 of them should be fixed before general release (GA). From the User's side:

- **Things go wrong.** One failed save can block every later save until the app restarts. An upgrade that fails on a full phone can open on empty records. An error that isn't fatal restarts the whole app. Back, and the App lock, throw away what the User was typing.
- **Money and dates are off in places.** Invoices are due on the day they are issued unless the User changes the date. Overdue hides a part payment. Amounts show as "US$" on screen but "USD" on PDFs. Nothing checks a total that is far larger than usual before it is issued.
- **Customers are hard to find and too easy to add twice.** Phone search misses other ways of writing a number. Any 5 digits pass as a phone number. A Customer can't be saved without one. Nothing warns when the same Customer is added again. Picking a contact asks to read all of them.
- **Sharing and reminders let the User down.** A missing PDF can never be shared again. Shared PDFs are named only by number. Tapping a reminder opens Home instead of the Customer. Reminders show Customer names on the lock screen.
- **The app is slow where it is used most.** Home redoes all its work on every visit. The Documents list runs queries for every row. Every money save re-reads the whole journal. Logos are kept at full size. The download is large.
- **Records are not safe enough.** Backups leave the phone only when the User shares one by hand. Every Backup grows with every PDF. Nothing notices the same records being used on two phones.
- **Daily use is slower than it should be.** Forms have no keyboard Next and Done. Save doesn't jump to the first wrong field. Some forms hide fields behind the keyboard. Touch targets are 44 instead of 48. The Price list has no search when adding lines. Do next rows have no actions on them.
- **The checks that keep this fixed are thin.** There is no linter, no package check in CI, and no screen tests.

## Solution

Fix the 55 points in 16 tickets. Each ticket is one workstream of points that live in the same code, so one agent session and one branch can take it. Every ticket is merged into `build/mvp`. `build/mvp` goes to main through one pull request, after the full CI passes on both emulators.

The tickets run in this order. They are blocked only where their code overlaps.

1. **Fix what goes wrong (tickets 01–06)**, in parallel: Saves and start-up; Keep what people type; Money, dates and issuing; Customers and phone numbers; PDFs and sharing; Reminders.
2. **Make it fast (07–10)**, after Saves and start-up: Home opens fast; Documents list opens fast; Saving money; Smaller app and backups.
3. **Keep records safe (11–12):** Backups off the phone; Privacy.
4. **Daily use (13–15):** Quicker forms; Do next actions; Feel and polish.
5. **Checks and tests (16)**, last, so the linter and the new tests cover the fixed code.

## User Stories

1. As a User, I want a save that fails to leave the app able to save again, so that one bad moment doesn't stop my work until I restart.
2. As a User, I want an upgrade that fails on a full phone to tell me so and keep my records, so that I never open the app to empty records.
3. As a User, I want an error that isn't fatal to show a message and let me carry on, so that the app doesn't restart under me.
4. As a User, I want saving to stay quick as my records grow, so that the app keeps up with a busy day.
5. As a User, I want to go Back to the screen I came from with what I typed still there, so that I don't type it again.
6. As a User, I want the App lock to return me to the screen I was on, so that unlocking doesn't lose my typing.
7. As a User, I want a warning before Back throws away a form I've changed, so that I don't lose work by accident.
8. As a User, I want an Invoice to be due a set number of days after it is issued unless I choose a date, so that Customers aren't overdue on day one.
9. As a User, I want to set that number of days for my Business, so that it matches how I'm paid.
10. As a User, I want an Overdue Invoice to still show what has been paid, so that I know what is really owing.
11. As a User, I want VAT periods to be right on 29 February, so that my figures hold in a leap year.
12. As a User, I want to type money the ways people write it (with spaces, "$", "US$" or "USD"), so that the form doesn't refuse a correct amount.
13. As a Customer, I want amounts written the same way on screen and on the PDF, so that the Document I receive matches what I was shown.
14. As a User, I want to be asked before issuing a total far above what I usually issue, so that a typing slip doesn't go out as a real Invoice.
15. As a User, I want phone search to find a Customer however the number was written, so that I find them the first time.
16. As a User, I want a phone number to be checked as a real phone number, so that a wrong number is caught when I type it.
17. As a User, I want to save a Customer without a phone number, so that I can record a walk-in Customer.
18. As a User, I want a warning when I add a Customer with the same name or phone as one I have, so that I don't keep two records of one Customer.
19. As a User, I want Customer search to wait until I stop typing, so that the list doesn't jump on every key.
20. As a Customer, I want my phone's contacts to stay private when the User picks my number, so that the app sees only the contact chosen. The pick itself needs no permission; after it, the app asks to read contacts only to fill that contact's email and address, and fills the name and number if the User refuses.
21. As a User, I want to share a Document's PDF even if its file went missing, so that I can always send it.
22. As a Customer, I want a shared PDF named with the Business, the Document and its number, so that I can find it in my files.
23. As a User, I want PDFs made without slowing the screen, so that the app stays smooth while one is made.
24. As a User, I want my logo made small when I pick it, so that PDFs and Backups stay small.
25. As a User, I want a reminder to open the Customer it is about, so that I can act on it straight away.
26. As a User, I want reminders set once when something changes, not each time I switch apps, so that the phone isn't kept busy.
27. As a User, I want reminders on the lock screen to leave out Customer names, so that anyone holding my phone can't read them.
28. As a User, I want Home to open at once each time I visit it, so that I can see what to do next without waiting.
29. As a User, I want the first screen to show before the open checks run, so that the app starts fast.
30. As a User, I want each tab to scroll smoothly with many records, so that a long list doesn't slow me down.
31. As a User, I want the Documents list to open fast with hundreds of Documents, so that I find one quickly.
32. As the Owner, I want CI to time Home, Documents and a Payment with a big sample database, so that slowness is caught before release.
33. As a User, I want recording a Payment to stay quick however many I've recorded, so that the app doesn't slow down over the years.
34. As a User, I want a smaller download, so that installing or updating costs less data.
35. As a User, I want a Backup that holds only what Restore needs, so that Backups stay small enough to keep and share.
36. As a User, I want my Backups copied off the phone on their own to a place I chose, so that losing the phone doesn't lose my records.
37. As a User, I want to be warned when the same records are in use on two phones, so that two sets of records don't drift apart without my knowing.
38. As a User, I want the app's screens hidden in the recent-apps view while the App lock is on, so that others can't see my figures.
39. As a Customer, I want my personal details removed when I ask, while the Documents already issued to me stay as issued, so that my privacy is respected and the books stay true.
40. As a User, I want Next and Done on the keyboard in every form, so that I move through fields without reaching for the screen.
41. As a User, I want Save to take me to the first field that needs fixing, so that I see what to change.
42. As a User, I want the field I'm typing in to stay above the keyboard on the Customer, Site and Job forms, so that I can see what I type.
43. As a User, I want buttons and rows big enough to tap with work gloves or rough hands, so that I don't miss.
44. As a User, I want to search the Price list, with the items I use most at the top, when adding lines, so that a Document takes seconds.
45. As a User, I want actions right on each Do next row, so that I can act without opening the record first.
46. As a User with large text on, I want tab names and screen titles to fit, so that I can read them.
47. As a User, I want everyday words written in ordinary case mid-sentence, so that the app reads naturally.
48. As the Owner, I want a linter, a package check in CI and screen tests for the invoice steps and Payment, so that these fixes stay fixed.

## Implementation Decisions

- **Workstreams are the unit of work.** Each ticket owns the points in one area of the code. Points that share a file go in one ticket, so parallel branches rarely touch the same lines.
- **Saves and start-up:** the transaction keeps an accurate depth when COMMIT fails, so later saves work. A failed upgrade stops on a clear message and leaves the old records untouched. Errors that aren't fatal are shown and logged without a restart. SQLite runs in WAL mode.
- **Keep what people type:** the shell keeps the screen underneath mounted on Back, so its state survives. The App lock covers the app instead of unmounting it. Forms that have changed ask before Back discards them.
- **Payment terms:** the Business gets a "payment due after" number of days, set in Settings like the Quotation valid days. It defaults to 7. A Draft with no due date takes issue date plus that number. Existing Issued Invoices keep their due dates.
- **Overdue with a part payment:** the status stays Overdue, and the list and Document screens also show what was Applied.
- **Money formatting:** one formatter is used on screen and in PDFs, and it writes "US$". Typed money accepts spaces, "$", "US$" and "USD", before or after the number.
- **Large-total check:** before issuing, the User is asked to confirm when the total is more than ten times the largest Invoice they have issued. With fewer than five Issued Invoices there is no check.
- **Phone numbers:** a number is stored as typed and compared as digits in international form, using the Customer's country. The check needs a plausible length for that country. A phone becomes optional for a Customer. A duplicate Customer (same name, or same phone) gets a warning the User can pass. The contact picker uses the system picker for one contact and its number, with no permission. After the pick the app asks for READ_CONTACTS, only to fill that contact's email and address; refused, it fills the name and number. WRITE_CONTACTS stays blocked.
- **PDF files:** a missing PDF file is made again from the Issued Document's frozen copy before sharing. The shared file is named from the Business, the Document type, its number and the Customer. PDF fonts load only when a PDF is made. The logo is read off the screen's thread and shrunk to a fixed size when picked.
- **Reminders:** a reminder carries the Customer it is about, and tapping it opens that Customer. Reminders are set when the records they depend on change, not on every app switch. Lock-screen text names no Customer. The backup check reads one stored time instead of scanning tables.
- **Home and Documents speed:** Home keeps its data between visits and reloads only what changed. Each tab is its own virtualised list. A Document's status comes from one query for the whole list. The indexes these queries need are added in a database upgrade step. CI times Home, Documents and recording a Payment against the large sample database and fails over a set limit.
- **Saving money:** a money save updates running figures instead of re-reading the journal. The figures are checked against a full re-read in tests.
- **Download and Backups:** release builds one APK per CPU type, with arm64 first. Google Play is not part of this work. A Backup leaves out PDF files that can be made again from frozen copies.
- **Backups off the phone:** the User picks a folder once, through Android's folder picker; it can be on a memory card or a cloud folder on the phone. After changes, at most once a day, the app writes the latest Backup there. The app itself makes no network calls. A Restore records which phone the records came from. The app warns when records from another phone are already here and both have changed since.
- **Privacy:** while the App lock is on, the app's screens are hidden from the recent-apps view and screenshots. "Remove personal details" on a Customer blanks their phones, email, WhatsApp and address. It keeps the name and every Issued Document unchanged, because accounting records must be kept.
- **Quicker forms:** every field says which field comes next. The last field's Done saves. Save scrolls to and focuses the first field with a problem. Forms keep the focused field above the keyboard. The touch-target token becomes 48. When adding lines, the Price list has search, and the items used most in the last 90 days come first.
- **Do next actions:** each Do next row carries its one main action (for example Record Payment, or Share PDF).
- **Feel and polish:** tab names and titles shrink or wrap at large text instead of cutting off. Everyday words drop their capitals mid-sentence; GLOSSARY terms keep theirs only where they name the defined thing. The dead later-test-build branch in the New sheet is removed.
- **Checks:** ESLint is added with the Expo config and runs in CI. CI checks packages for known problems. Three flagged packages move to fixed versions. Screen tests cover the invoice steps and Payment screens.

## Testing Decisions

- A good test drives a module through its interface and checks what the User or the records would see. It never checks how the module does it.
- Test-first (`/tdd`) for every bug fix: write a failing test that shows the bug, then fix it.
- The modules tested are: the database layer (transactions, upgrade failure, WAL), documents (issuing, due dates, status, totals check, the list), core amounts and status, people (phones, duplicates, removing personal details), PDF files, reminders, ledger (running figures against a full re-read), backup (what it holds, restore origin), and the forms modules for focus order and first problem.
- Prior art: the Vitest suites beside each module, for example the documents, people and ledger tests, and the forms tests added in the shape work. The launch check and smoke run on both emulators cover screens.
- Speed is measured, not guessed. Ticket 08 adds timings to CI with the large sample database, and the speed tickets report before and after.
- Screen tests (ticket 16) use React Native Testing Library at the screen's interface: what is typed, what is shown, what is saved.

## Out of Scope

These 32 points come after GA. They are listed so they aren't lost, and they get tickets in a later spec.

- **Money, dates and issuing:** R2-1 (drawing a signature is the only way to issue).
- **PDFs and sharing:** R5-3 (send a Draft for discussion), 2P-8 (send on WhatsApp with a ready message), R5-1 (Customer statement of what's owed).
- **Reminders:** 2P-7 (reminders for overdue Invoices, Quotations and Deposits), AST-4 (Monday summary notification).
- **Database thread:** R7-1 (all database work runs on the screen's thread).
- **Privacy:** 2P-16 (encrypt the database itself).
- **Checks:** R10-3 (big files).
- **Quicker forms:** AST-2 (fill in last price and usual Site), 3P-5 (make again: copy an earlier Invoice, about 5 taps saved), recent Customers first when picking a Customer (2026-12-23).
- **Home:** AST-1, HOME-1, HOME-3, HOME-4, LAY-3. Home shows what needs doing today and keeps no lists of its own (2026-12-23).
- **Customer rows:** LAY-1, LAY-2, IDEA-3. A Customer shows their Jobs and what they owe, with no Documents list of its own (2026-12-23).
- **Finding things:** 3P-4, R6-2, IDEA-4. One Search at the top of every tab finds Customers, Jobs, phone numbers and Document numbers (2026-12-23).
- **Feel:** FEEL-7, FEEL-4, FEEL-3.
- **Jobs:** JOBS-3, JOBS-2, JOBS-1, IDEA-1, IDEA-2. Owner's decisions, 2026-12-23: the word stays "Job"; tabs become Home, Jobs, Customers, Money, each thing listed once; a Job holds its Quotations, Invoices and Payments; Drafts with no Job show at the top of Jobs; a Job's stage is worked out from its records, with only On hold and Cancelled set by hand; big work later gets payment stages inside the Job, not a new word. The Documents tab is removed last, once the Jobs tab and Search work.
- **Assistant:** AST-3.
- **Shona and Ndebele:** 2P-14.

Closed with no change: LAY-4 (spacing already uses the tokens).

## Further Notes

- **Decisions for the Owner, outside this work:** IDEA-5 (whether ZiG is needed soon) and AST-5 (Ask Mhizha, opt-in, totals only). If either goes ahead, it gets its own spec.
- **Rules for every ticket:**
  - Use the GLOSSARY's words. Never name the reference user.
  - Any change a User can see follows `DESIGN-SYSTEM.md` and the ui-standards quality bar.
  - App copy is plain and natural, with no exaggeration.
  - A database change is a new upgrade step; existing steps never change.
- **Network and data rules:** `pnpm audit` and any CI package check send the package list to npm, so ask the Owner before running them (ticket 16). No client data or signing keys go in the repo.
- **Review corrections** found when the points were checked are written into each ticket. The main one: R9-2's real cause is the depth counter after a failed COMMIT, and it is rated High.
