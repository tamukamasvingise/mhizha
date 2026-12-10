# Mhizha fast start and short forms: spec

Status: ready-for-agent

Map: [Mhizha fast start and short forms](map.md). Build tickets: [.scratch/mhizha-ux-build/issues/](../mhizha-ux-build/issues/). The wording of every changed line is in the companion table, [copy-table.md](copy-table.md), which is part of this spec. Version 1 is described in [the v1 spec](../mhizha-v1/spec.md); this pass changes it, and the last build ticket brings that spec in line.

## Problem Statement

The User is a construction contractor who wants to spend as little time in the app as possible. Today, before they can send their first Invoice, Mhizha walks them through a setup wizard of up to 11 screens, then forms that show every field at once: a new Customer alone shows 13 fields, 12 of them optional, including Province and Country. Getting from first open to a shared Invoice takes about 22 taps past at least 60 fields, when only 4 are needed. Instruction lines run up to 40 words, and the long explanations (Deposits, Credit, Discount shares, entering Documents again after a restore) sit on the screens where they slow everyone down every time.

Addresses ask for things Zimbabwe does not use (Province, Country, a postcode-style layout) and do not fit how places are actually described (stand numbers, streetless townships, buildings and complexes). Phones are bare lists with no way to say which is the office line. The signature belongs to the Business, so nobody is named on what they sign. The launcher icon is Expo's blue starter image.

## Solution

A new install asks only for the User's name and number, offers Restore and App lock, and lands on Home. From there a first Invoice can be shared with at most 4 typed fields. Everything else is asked when it first matters, or waits on a "Finish setting up" card on Home and in Settings.

Every form shows only its required fields. Every optional field sits behind one "More details" row, which opens a sheet and then shows what was filled as a short summary. Addresses become Street address, Building or complex, Suburb, Town or city, with the Town suggested from the Suburb. Phones become one field with "+ Add another number" and an optional tag. The User gets their own record (Settings › You) with a name, phone, optional position and the signature, which is asked at the first Issue and printed with their name and position on every signature section.

Every lead, hint and message follows short copy rules, enforced by a test. Explanations move to Help, reached by a "How this works" link. The app wears one mark, the chevron, in Mhizha's orange.

## User Stories

### First open

1. As a new User, I want the first screen to tell me in a sentence what Mhizha is for, so that I know I'm in the right app.
2. As a new User, I want to give only my name and phone number before I start, so that I can get to work in under a minute.
3. As a new User, I want no account, password or SMS code, so that I can start without internet.
4. As a returning User on a new phone, I want to be offered Restore from backup straight after my name and number, so that I get my Customers, Documents and Payments back before I do anything else.
5. As a new User, I want to skip Restore with one tap, so that a first-time start isn't slowed by it.
6. As a new User whose phone has a screen lock, I want to be asked once whether to lock Mhizha with it, so that nobody holding my phone can open my records.
7. As a new User whose phone has no screen lock, I want the App lock step skipped, so that I'm not offered something I can't use.
8. As a new User, I want to land on Home after these few screens, so that I can make a Quotation or Invoice straight away.
9. As a new User, I want my name and number to stand in for my Business's name and phone until I set the Business up, so that my first Invoice can go out at once.
10. As a new User, I want the Start date, Accounting period and Document numbers to start at sensible values without being asked, so that I'm not stopped by questions I don't understand yet.

### Finishing setup later

11. As a User, I want a "Finish setting up" card at the top of Home listing what's left (Set up your business, Your profile, Logo and colours, How customers pay you), so that I can finish setting up when I have a minute.
12. As a User, I want each card item to open only that part, so that I never face one long page.
13. As a User, I want each card item ticked when it's done, so that I can see what's left.
14. As a User, I want the card to go away when everything is done, or when I tap Hide, so that Home stays clean.
15. As a User who hid the card, I want Settings to show what's still unfinished, such as "Not finished: logo, payment details", so that I can still find it.
16. As a User setting up my Business, I want to give it its own name, phone and address, so that my Documents show the Business and not just me.
17. As a User saving my Business for the first time, I want to be asked once whether anyone owed me money from before today, so that my opening balances are captured without a setup step.
18. As a User, I want Settings grouped as You, Your business, Documents, Records and This phone, so that I can find a setting by what it's about.
19. As a User, I want Your business split into short pages (name and logo, contact and address, look, how customers pay you), so that each change is quick.
20. As a User, I want to change my Document numbers, Start date and Accounting period later in Settings, so that the silent defaults never trap me.
21. As a User, I want the Start date to lock once my first Document or Opening balance exists, so that my records stay consistent.
22. As a User issuing my first Document of a type, I want the confirm sheet to show "Number: INV-1 · Change", so that I can carry on from my old numbering if I had one.
23. As a User issuing my first Invoice with no payment details saved, I want one ignorable "Add how customers pay you" link, so that I'm reminded without being blocked.

### Me, my signature and position

24. As a User, I want Settings › You to hold my name, phone numbers, position and signature, so that the person behind the Business is kept separate from the Business.
25. As a User, I want to be asked to draw my signature the first time I Issue any Document, so that I'm not asked for it before it's needed.
26. As a User, I want nothing issued without my signature, so that no Document ever shows an empty signature line.
27. As a User who already drew my signature in Your profile, I want not to be asked again at the first Issue, so that I'm not asked twice.
28. As a User, I want each signature section to print my signature, my name and my position (left out when empty) under its label ("Prepared by", "Authorised signature", "Received by", "Issued by", "Paid by"), so that my Customers can see who signed.
29. As a User, I want an Issued Document to keep the name and signature it was issued with, so that changing them later doesn't change past Documents.
30. As a User, I want my position to be free text, so that I can call myself what my organisation calls me.

### More details

31. As a User, I want every form to open with only the fields that must be filled, so that I can save in seconds.
32. As a User, I want one "More details" row above the main button that names what's inside, so that I know where the optional fields are.
33. As a User, I want "More details" to open a sheet of the optional fields with Done at the bottom, so that adding them is one place.
34. As a User, I want what I filled to show as a short summary on the form (at most 3 lines, then "and 2 more"), so that I can see it without opening the sheet.
35. As a User, I want Done, ✕ and the back button all to keep what I typed, and nothing stored until the form's own Save, so that I never lose typing.
36. As a User who typed a wrong email, I want Done to stay open with the error marked, and ✕ to leave "! Check Email" on the row, so that I can't save a mistake unknowingly.
37. As a User on a form that is already a sheet (Invoice line, Opening balance, New Job), I want More details to be a second page with a back arrow, so that a sheet never opens on a sheet.
38. As a User, I want no label to say "(optional)", so that forms are shorter to read: what's open is required, what's behind More details is optional.

### Customers, Sites and Jobs

39. As a User adding a Customer, I want only Name and Phone open, plus "Fill in from phone contacts", so that adding one takes seconds.
40. As a User, I want company or organisation, WhatsApp number, email, address, tax number, first Site and note behind More details, so that I add them only when I have them.
41. As a User adding a Site, I want only the Site name, Suburb and Town or city to be required, so that I capture where the work is without the rest.
42. As a User adding a Site for a Customer with an address, I want the Site to start filled with that address, so that I don't type it twice.
43. As a User starting an Invoice or Quotation for a Customer with no Jobs, I want the Job step to open straight on "What is the work?", so that there's no empty list to pass.
44. As a User whose Customer has exactly one open Job, I want that Job chosen for me, shown on Check and issue where I can change it, so that I skip a step I don't need.
45. As a User, I want "At which Site?" asked only when the Customer has more than one Site, so that I'm not asked an obvious question.

### Addresses

46. As a User, I want an address to be Street address, Building or complex, Suburb, and Town or city, so that it fits how places are described here.
47. As a User, I want Street address to take a stand number such as "Stand 4521", so that streetless places fit.
48. As a User typing a Suburb, I want matching suburbs suggested with their towns, such as "Greendale, Harare", so that I don't type the Town.
49. As a User typing a Suburb that's in two towns, I want both offered, so that I can pick the right one.
50. As a User, I want suburbs I typed before to be suggested too, so that the list learns my area.
51. As a User whose Suburb isn't in any list, I want to type it and the Town by hand, so that the list never stops me.
52. As a User, I want the suggestions to work offline, so that I can use them on site.
53. As a User, I want never to be asked Province or Country, so that the form stays short.
54. As a User's Customer, I want addresses printed on one line in postal order without empty parts, Province or Country, so that the Document reads cleanly.
55. As a User, I want Settings to credit the map data used ("About Mhizha"), so that the app respects the data's licences.

### Phones

56. As a User, I want one Phone field with "+ Add another number", so that most Customers need one field and some can have more.
57. As a User, I want to tag a number as Mobile, Business, Direct line, Home or Other, so that I and my Customers know which number is which.
58. As a User, I want tags to be optional and never filled in for me, so that I tag only when it helps.
59. As a User, I want to remove an added number with ✕, so that mistakes are easy to undo.
60. As a User, I want the Business to hold more than two numbers, so that a bigger firm can list every line.
61. As a User on a Customer screen, I want each number on its own row with its tag, tap to dial, so that I can call the right line.
62. As a User, I want the WhatsApp button to work as today (the WhatsApp number or else the first number), so that nothing I rely on changes.
63. As a User's Customer, I want each number printed with its tag in front ("Business 024 270 1234 · 077 123 4567"), so that I know which to call.
64. As a User importing from phone contacts, I want numbers to come in untagged, so that the phone's own labels don't mislead.

### Shorter Documents and Payments

65. As a User adding an Invoice line, I want Description, Quantity (starting at 1) and Unit price open, and Unit behind More details, so that a line is three fields.
66. As a User adding a Price list item, I want Name and Unit price open, so that saving one is quick.
67. As a User on Check and issue for an Invoice, I want Due date, Order No. and Discount behind More details, and the Invoice due on its issue date unless changed, so that issuing is fast.
68. As a User, I want Deposit to apply, Credit to apply, Discount share and Receipt numbers after a restore shown only when they apply, so that I see them exactly when they matter.
69. As a User on Check and issue for a Quotation, I want Valid until, Deposit asked, Lead time and Discount behind More details, so that a Quotation issues as fast as an Invoice.
70. As a User, I want to set how many days my Quotations are valid for in Settings › Documents (starting at 30), so that each new Quotation uses my own number.
71. As a User, I want to change Valid until for one Quotation, shown in the summary as "Valid 14 days", so that I can make exceptions.
72. As a User recording a Payment when only one Invoice or Deposit is owed, I want "Pays INV-0012 · Change" instead of a list, so that I confirm rather than choose.
73. As a User, I want "Separate receipts" behind More details, so that the Payment form shows only what most Payments need.
74. As a User recording a Refund when only one Deposit or Credit is held, I want it chosen and the Amount filled with all of it, so that a full refund is one tap.
75. As a User adding an Opening balance, I want Old invoice number, date, Note and Job on a second page, so that the common case is quick.

### Words and Help

76. As a User, I want every line to be short, plain and in the words a person would use, so that I can read it at a glance.
77. As a User, I want warnings about losing records or money to stay on screen in full, so that I never miss them.
78. As a User, I want Issue confirm lines to tell me plainly that issuing can't be undone, so that I issue on purpose.
79. As a User who wants to understand a screen (Deposits and Credit, Discount share, entering Documents again after a restore, Opening balances, Start date, sales before the Start date), I want a "How this works" link to its Help topic, so that the explanation is there when I want it and out of the way when I don't.
80. As a new User, I want a "Get started" tutorial first in Help, so that I can see the whole path from first open to a shared Invoice.
81. As a User, I want the Help tutorials to match the screens I see, so that following them works.
82. As a contributor, I want the copy rules written in DESIGN-SYSTEM.md and checked by a test, so that new lines stay short.

### The mark

83. As a User, I want Mhizha's own icon on my home screen in its orange, so that I can find it among my apps.
84. As a User with a themed home screen, I want a one-colour icon, so that Mhizha fits my theme.
85. As a User, I want the same mark on the splash, on Home and in the launcher, so that the app feels like one thing.
86. As a User, I want reminder notifications to carry Mhizha's mark, so that I know where they come from.

### Owner and release

87. As the owner, I want each build ticket delivered as its own pull request into build/v1, tested on its own, so that I can review and merge one change at a time.
88. As the owner, I want the emulator checks on Android 10 and 16 to prove the quick start and, from Home, a shared Invoice with at most 4 typed fields, so that the promise of this pass is tested, not hoped.
89. As the owner, I want the Android 10 launch check fixed before anything else, so that every later pull request can be judged on a green check.
90. As the owner, I want the v1 spec updated to describe the app as shipped, so that the spec and the app agree when v1.0.0 is tagged.

## Implementation Decisions

Each decision lives in its ticket on the map; these are the parts a builder needs, with a link to the full answer.

### First open ([The quick start screen](issues/03-the-quick-start-screen.md))

- The setup wizard is removed. First open is Welcome → Your name and number → Restore from backup → App lock (only when the phone has a screen lock) → Home.
- Welcome: "Welcome to Mhizha" above the title "Less paperwork. More building.", the body in the ticket, one button "Continue".
- Your name and number: name and one phone, both required, with the phone control from Phones below; button "Next". Saving creates the User and, until "Set up your business" is saved, the Business takes the same name and numbers.
- Restore from backup: a new restore icon (a circular arrow in the app's icon style), "Restore" and "Skip". Restoring replaces the name just typed; re-entry works as today.
- App lock: "Lock Mhizha?", "Lock with my phone's lock" / "Not now".
- Silent defaults: Start date today, Accounting period as today's default, Document numbers 1, App lock as chosen.
- The first Issue of each Document type shows "Number: INV-1 · Change" on its confirm sheet.
- The Start date may change until the first Document or Opening balance exists, then locks.

### Finishing setup later ([Finishing setup later](issues/04-finishing-setup-later.md))

- A "Finish setting up" card at the top of Home lists, in order: Set up your business, Your profile, Logo and colours, How customers pay you. Each is ticked when done and opens only its own page. It goes when all four are done, or for good on "Hide".
- Done means: Business has its own name, phone and address saved; the User's signature is drawn; a logo or colours are saved; at least one payment detail is saved.
- After "Set up your business" is first saved, ask once: "Does anyone owe you money from before today?" (Yes, add them / No).
- Settings becomes five groups: You; Your business (name and logo, contact and address, look, how customers pay you, each a short page); Documents (Document numbers, Price list, Payment methods, Quotation validity); Records (Start date, Accounting period, Opening balances, sales before the Start date); This phone (App lock, Back up, Restore). Unfinished card items show under Your business when the card is hidden.
- The eight setup leads become the leads of their Settings pages (wording in [Copy rules and instruction text](issues/09-copy-rules-and-instruction-text.md)).

### The User ([Who signs and authorises](issues/11-who-signs-and-authorises.md), [The person's role in the app](issues/12-the-persons-role-in-the-app.md))

- The User is one stored record: name, phone list, optional free-text position, signature. One User per phone.
- The signature moves from the Business to the User.
- At the first Issue of any Document with no signature drawn, a "Draw your signature" sheet opens; when saved, the Document Issues. Nothing Issues without a signature.
- Every signature section prints the signature, the User's name and the position (left out when empty) under its label: Quotation "Prepared by", Invoice "Authorised signature", Receipt "Received by" (and "Issued by" on a Receipt for an applied Deposit or Credit), Refund "Paid by". No phone or contact line.
- An Issued Document's PDF is made once and kept, so it keeps the name and signature it was issued with.

### The more-details pattern ([The more-details pattern](issues/05-the-more-details-pattern.md))

- One shared component, used by every form. It takes the form's optional fields as groups and gives back the row, the sheet (or second page) and the summary.
- Row: "More details" with a chevron, above the main button. Empty: a grey line naming what's inside. Filled: one line per filled group, in field order, at most 3 then "and N more".
- Sheet titled "More details", Done at the bottom, small grey headings only for groups such as Address.
- Done, ✕ and back keep typing; nothing is stored until the form's Save. Done validates and stays open on error; closing with an invalid field marks the row "! Check Email" in `bad`, and Save opens the sheet at that field.
- On forms that are already sheets, More details is a second page of the same sheet with a back arrow. Never a sheet on a sheet.
- "Fewer details" (fold the summary to one row with "3 added") is built only if it's little work.
- No label anywhere says "(optional)".

### Fields per form ([Essential fields per form](issues/08-essential-fields-per-form.md))

| Form | Open (required, or shown when it applies) | Behind More details |
|---|---|---|
| Customer | Fill in from phone contacts (new only), Name, Phone (now required) + Add another number | Company or organisation, WhatsApp number, Email, Address, Tax number, First Site name, Note |
| Site | Site name, Suburb, Town or city | Street address, Building or complex, contact person, their phone (untagged) |
| Business | Name; Phone; Street address, Suburb, Town or city | Building or complex, and today's other optional Business fields |
| Job step | "What is the work?" when no Jobs; skipped with exactly one open Job; list when two or more; Site asked only with two or more Sites | |
| Invoice line | Description (on a new Invoice for a Job, the first line's starts as the Job's "What is the work?" text, kept or typed over), Quantity (starts at 1), Unit price | Unit |
| Price list item | Name, Unit price | Unit |
| Check and issue, Invoice | Deposit to apply, Credit to apply, Discount share, Receipt numbers after a restore, each only when it applies | Due date (defaults to issue date), Order No., Discount |
| Check and issue, Quotation | | Valid until (issue date plus the Business's days, summary "Valid 14 days"), Deposit asked, Lead time, Discount |
| Payment | Amount, Date received (today), How they paid; "Pays INV-0012 · Change" when one thing is owed | Separate receipts |
| Refund | Every field; the one held Deposit or Credit chosen, Amount filled with all of it | |
| Opening balance | Customer (from Settings), What was it, Amount, What the money was for (when money was held) | Old invoice number, Date of the old invoice, Note, Job |

- "Quotations are valid for" (days) is set in Settings › Documents, stored with the Business, starting at 30. It replaces the fixed 30 days.

### Addresses ([How addresses work in Zimbabwe](issues/02-how-addresses-work-in-zimbabwe.md), [Address fields](issues/06-address-fields.md), [A built-in list of suburbs](issues/13-a-built-in-list-of-suburbs.md))

- Fields in order: Street address (free text, stand numbers too), Building or complex, Suburb ("Or township or growth point"), Town or city. Province and Country are never asked.
- Customer: the whole address is one "Address" group behind More details. Site and Business: as in the table above.
- An address module owns: suggestions for a typed Suburb (built-in list plus every Suburb and Town pair the User typed before; both towns where a name is in two), filling Town or city and storing Province and Country unseen on a pick, and formatting one postal-order line without empty parts: "Unit 4 Eastgate, 8 Cambridge Close, Kamfinsa, Harare". Province and Country never print, except a Country that differs from the Business's.
- Country defaults to Zimbabwe.
- The built-in list (about 440 suburbs, about 20 KB) ships as data from OpenStreetMap (its own ODbL file) and GeoNames (CC BY 4.0). Settings gets "About Mhizha": version, GPL-3.0 licence, "© OpenStreetMap contributors" (link to openstreetmap.org/copyright) and "GeoNames".
- Contacts import maps street to Street address, city to Town or city, region to Province, country to Country.

### Phones ([Phone numbers and tags](issues/07-phone-numbers-and-tags.md))

- One phone-list control: a Phone field with a "Tag" chip at its right edge (Mobile, Business, Direct line, Home, Other with a typed word), "+ Add another number", ✕ to remove. Used on Customer, Business and the User. Added numbers stay in view.
- A tag is optional, at most one per number, never filled in by Mhizha. Contacts come in untagged.
- WhatsApp is unchanged: the Customer's WhatsApp number (behind More details); the button opens it, or else the first number.
- Customer screen: each number on its own row with its tag; tap dials. Call dials the first number, as does the Review screen's Call.
- PDFs print every number with its tag in front: "Business 024 270 1234 · 077 123 4567". "Cell:" goes.

### Data changes

All in one database upgrade step. Change the data model only where a form has nowhere to store what it captures.

- A new User record: name, phone list, position, signature.
- The signature moves from the Business to the User.
- Phone lists on Business, Customer and User hold number-and-tag pairs. The Business's two-number cap goes. The Customer's WhatsApp number and the Site's contact phone are unchanged.
- Customer and Site gain `building`. Street address uses the existing address line; the Business's second address line holds Building or complex. Province and Country stay and are filled automatically.
- The Business gains "Quotations are valid for" days (default 30).
- The app stores whether the Business has been set up, whether the card was hidden, and whether the Opening balances question was asked.
- Data made before this pass need not be upgraded or restored (no users yet). The every-push upgrade test on saved sample databases must still pass.

### Words and Help ([Copy rules and instruction text](issues/09-copy-rules-and-instruction-text.md), [Shortened lines and Help topics](issues/15-shortened-lines-and-help-topics.md))

- Tone: natural, professional, "you", no filler, no over-promising. Glossary terms keep their capitals.
- Leads: one sentence, at most 12 words, only where the title doesn't say it. Hints: at most 8 words, only for an example, format or limit. Messages: at most 12 words. Errors end "Try again, or send a problem report."
- Loss warnings: at most 20 words, always on screen. Issue confirm lines for Quotations, Invoices and Refunds count as loss warnings.
- Hints with numbers keep only the fact and its numbers ("US$200 Deposit held on QUO-0004.").
- A "Words" section in DESIGN-SYSTEM.md holds these rules as a hard rule. A test fails on a lead over 12 words or a hint over 8, with an allow-list for loss warnings.
- Every changed line's wording is in [copy-table.md](copy-table.md), sections 1–7.
- Help (copy-table section 8): a new first tutorial "Get started"; Quotation, Invoice, Payment, Backup and Restore tutorials updated for More details, the Job step and the new Settings groups; six new topics opened by "How this works" (Deposit and Credit; Discount share; Entering Documents again after a restore; Opening balances; Start date; Sales before the Start date), in the app's Help only, not on the site.

### The mark ([App icon in Mhizha colours](issues/10-app-icon-in-mhizha-colours.md))

- The chevron is the one mark: launcher, adaptive icon, themed icon, notification icon, splash and the in-app mark beside "Mhizha". The house mark goes.
- Flat colours from the tokens only: `brand` #C2410C / #FB923C on `page` #F6F7F7 / #0A0A0A. No gradient, shading or shadow.
- Launcher and adaptive: white chevron on a flat #C2410C plate, inside the safe zone.
- Themed and notification: one one-colour chevron file; the notification's colour stays #C2410C.
- Splash: the chevron alone, `brand` on `page`, light and dark.
- Every Expo template image in the assets is replaced.

### Delivery ([The spec and its build tickets](issues/14-the-spec-and-its-build-tickets.md))

- Twelve build tickets, 00 to 11. Each gets its own branch `build/ux-NN-<slug>` from build/v1 and its own pull request into build/v1. The owner reviews and merges each one alone.
- A ticket starts only when the tickets blocking it are merged. Before review, it merges build/v1's latest.
- CI never cancels a running check.
- build/v1 is carried to main by PR #1. v1.0.0 is tagged after that, by the owner.

## Testing Decisions

A good test checks what the User or a Customer sees: a form's fields, a printed line, a suggestion, a stored record read back. It never checks how a component is built.

The seams, highest first:

1. **The emulator checks on Android 10 (2 GB, 720p) and Android 16.** The launch check and the adb smoke run already exist. They must prove:
   - the quick start reaches Home with Restore offered;
   - from Home, after the quick start, a shared Invoice PDF takes at most 4 typed fields: the Customer's Name and Phone, "What is the work?" and the Unit price (a hard check, counted by the script from Home; the quick start's 2 fields are reported apart; owner, 2026-12-10);
   - the Finish setting up card shows, and goes when hidden;
   - More details opens, and a filled field shows as a summary;
   - a Suburb suggests its Town;
   - a phone tag prints on the PDF;
   - the signature is asked at the first Issue;
   - no Expo template image is left in the APK;
   - Backup, Restore, Deposits, Credit, Cancel and Write-off work as today;
   - every changed screen is screenshotted light and dark.
2. **Vitest on plain TypeScript, every push.** New logic lives in plain modules, free of Expo, written test first:
   - the address module: suggestions, two-town names, learned pairs, the one-line format;
   - phone lists: number-and-tag pairs and how they print;
   - the card's done-ness;
   - the Job step's choice (none, one, many);
   - "Pays INV-0012" and the one-held Refund shortcut;
   - Quotation Valid until from the Business's days;
   - signature sections on each PDF, checked through the page the PDF is made from.

   Prior art:
   - src/people tests for Customers and contacts;
   - src/pdf tests for PDF content;
   - src/documents tests for issuing;
   - src/payments tests for Payments.
3. **Database upgrade step on Node's built-in SQLite.** Upgrade and read back: the User, phone pairs, `building`, validity days. The saved sample databases still upgrade. Prior art: src/db tests and src/release samples tests.
4. **The words test.** It reads every lead and hint in the screens and in Help and fails a lead over 12 words or a hint over 8, except the allow-listed loss warnings. Prior art: src/help tests.

Money and ledger tests (the seven rules, the fast-check sequences) stay as they are and must stay green: this pass changes no posting.

## Out of Scope

- Upgrading or restoring data made before this pass (no users yet, only test data).
- Directors' or members' names on Quotations; recording who authorised a Write-off or Cancel; several people on one phone.
- Terms and conditions on Welcome ("Agree and continue").
- GPS, maps, location pins.
- Anything that uses the internet: maps, logins, address look-up, knowing which numbers are on WhatsApp.
- Users outside Zimbabwe and their own suburb lists.
- Any change to money, the ledger or posting rules.

## Further Notes

- DESIGN-SYSTEM.md and GLOSSARY.md are hard rules for every ticket. New screens follow the ui-standards bar, light and dark.
- The chevron comes from Expo's starter template; the owner chose to keep it (2026-12-05).
- The OSM suburb data ships as its own ODbL file beside the GPL-3.0 code.
- The Android 10 launch check failing on PR #1 is not yet diagnosed; ticket 00 does that first, so every later pull request has a working check.
