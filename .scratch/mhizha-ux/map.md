# Mhizha fast start and short forms

Label: wayfinder:map

## Destination

A reviewed spec and tickets for a "fast start and short forms" pass on Mhizha, ready to build with implement-spec on a branch from build/v1. The v1.0.0 tag waits until this pass is merged (owner, 2026-12-04).

## Notes

- Skills: grilling, domain-modeling; ui-standards and prototype for anything visible; research for research tickets. DESIGN-SYSTEM.md and GLOSSARY.md are hard rules.
- Users are construction contractors who should spend as little time in the app as possible. Nobody sees, or is made to fill in, information they don't need. Capture what matters now; let them add the rest later, from the form or from Settings.
- This is optimising, not new features. Change the data model only where an optimised form has nowhere to store what it captures; never provision for guessed future needs (owner, 2026-12-04).
- Facts gathered while charting: the setup wizard has up to 11 steps and only the Business name is required; phones are stored as lists with no type; Business has no WhatsApp field; there is no location code or permission; the launcher icons are Expo's template.
- Commit and push map and ticket updates without asking.

Settled while charting:

- Fast start: a few short screens, then Home (detail in The quick start screen). Logo, colours and address wait on a "Finish setting up" card on Home. Everything set up later can also be changed in Settings.
- Address: Street address, Building or complex, Suburb, Town or city; Province and Country filled in from the Suburb, never asked (owner, 2026-12-05; detail in Address fields).
- Phone: one number field with "+ Add another number"; each number may carry a tag saying what kind it is (Mobile, Business, Direct line, Home, Other); WhatsApp stays as today (owner, 2026-12-05; detail in Phone numbers and tags).
- Optional fields are hidden on every form. Only required fields show at first; every optional field sits behind "More details" (owner, 2026-12-05; how it works: The more-details pattern).
- App icon: keep the current drawing (the chevron) in Mhizha's orange (detail in App icon in Mhizha colours).

## Decisions so far

- [UX audit of the current app](issues/01-ux-audit-of-the-current-app.md): about 22 taps and 60 fields before the first Invoice is shared, where 4 fields are needed; findings in audit/ux-audit-build-v1.md.
- [How addresses work in Zimbabwe](issues/02-how-addresses-work-in-zimbabwe.md): Number (free text, stand numbers too), Street (optional), Suburb, Town or city; Building or complex optional; no province or postcode.
- [The quick start screen](issues/03-the-quick-start-screen.md): Welcome → your name and number → Restore from backup → App lock → Home; the Business starts with the person's name; defaults silent, changeable in Settings.
- [Who signs and authorises: the person behind the Business](issues/11-who-signs-and-authorises.md): no law needs a person's signature on any Document; the Business is the party and its User signs as custom (Prepared by, Authorised signature, Received by, Paid by); the owner approves Refunds, Write-offs and Cancels when there is staff.
- [The person's role in the app](issues/12-the-persons-role-in-the-app.md): Settings › You holds name, phone, signature (required) and a free-text position; the signature moves to the User and is asked at the first Issue; signature sections print signature, name and position; no Contact line.
- [Finishing setup later](issues/04-finishing-setup-later.md): a Home card lists Set up your business, Your profile, Logo and colours, How customers pay you, and goes when done or hidden; everything else is asked when it first matters; Settings becomes You, Your business, Documents, Records, This phone.
- [The more-details pattern](issues/05-the-more-details-pattern.md): one "More details" row above the main button opens a sheet of the optional fields; filled ones show as a short summary on the form; in forms that are already sheets it becomes a second page; prototype on branch prototype/more-details.
- [Address fields](issues/06-address-fields.md): Street address, Building or complex, Suburb, Town or city; behind More details on Customers, Suburb and Town required on Sites and Business; Suburb suggests the Town from a built-in list and past entries; one new building column; prints on one line without Province or Country.
- [A built-in list of suburbs](issues/13-a-built-in-list-of-suburbs.md): OpenStreetMap and GeoNames give about 440 suburbs in about 30 towns, about 20 KB, shippable with credits (ODbL file, CC BY); too thin to rely on, so it only suggests.
- [Phone numbers and tags](issues/07-phone-numbers-and-tags.md): one Phone field plus "+ Add another number" on Customer, Business and You; optional tags Mobile, Business, Direct line, Home, Other; phone lists hold number-and-tag pairs; tags print before the number; WhatsApp unchanged; contacts come in untagged.
- [Essential fields per form](issues/08-essential-fields-per-form.md): only Name and Phone open on a new Customer; the Job step skips itself with one open Job; Unit, Due date, Order No., Discount, Quotation terms and Separate receipts go behind More details; Quotations take the Business's own validity days from Settings › Documents; Payment and Refund keep their fields, with one-choice shortcuts.
- [Copy rules and instruction text](issues/09-copy-rules-and-instruction-text.md): natural, professional wording with no filler or over-promising; leads one sentence of 12 words at most, hints 8 words and only for an example, format or limit; loss warnings up to 20 words stay on screen; explanations move to Help behind a "How this works" link; rules go in DESIGN-SYSTEM.md with a word-count test.
- [App icon in Mhizha colours](issues/10-app-icon-in-mhizha-colours.md): the chevron is the one Mhizha mark, launcher and in-app (the house goes); one flat orange from the tokens, no gradient; white chevron on a #C2410C plate for the launcher, `brand` on `page` for the splash; one one-colour file for themed and notification icons.
- [The spec and its build tickets](issues/14-the-spec-and-its-build-tickets.md): spec.md plus 12 build tickets (00 fixes the Android 10 check first); one branch and pull request per ticket into build/v1, each reviewed and merged by the owner; emulator checks prove the quick start and at most 4 typed fields to a shared Invoice; CI never cancels a running check.
- [The spec and its build tickets](issues/14-the-spec-and-its-build-tickets.md): spec.md plus 12 build tickets (00 fixes the Android 10 check first); one branch and pull request per ticket into build/v1, each reviewed and merged by the owner; emulator checks prove the quick start and at most 4 typed fields to a shared Invoice; CI never cancels a running check.

## Not yet specified

- (none: Assembling the spec graduated into The spec and its build tickets and Shortened lines and Help topics)

## Out of scope

- Upgrading or restoring data made before this pass: the first release has no users yet, only test data (owner, 2026-12-05).
- Directors' or members' names on Quotations, recording who authorised a Write-off or Cancel, and several people on one phone: new features, not shorter forms (owner, 2026-12-05; see The person's role in the app).
- Terms and conditions to accept on Welcome ("Agree and continue"): later, once terms exist (owner, 2026-12-04).
- Finding the location by GPS or a map: for a later version, once addresses are captured well (owner, 2026-12-04).
- Using the internet for maps, a login, address look-up, or knowing which numbers are on WhatsApp: a later version; this pass stays offline (owner, 2026-12-05; see Phone numbers and tags).
