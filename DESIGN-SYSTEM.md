# Mhizha design system

The look of the Mhizha app. Taken from the Main screens prototype (branch `prototype/main-screens`, decision in `.scratch/mhizha-v1/issues/09-main-screens-prototype.md`). The values live in `src/ui/tokens.ts`; that file is the only place a raw colour or size may appear. `src/ui/tokens.test.ts` checks every colour pair below meets WCAG contrast in both modes.

## Stack

Expo SDK 58, React Native, TypeScript. Phone only, portrait. Styles are React Native `StyleSheet` objects built from the tokens; icons are `react-native-svg`. The ui-standards rules apply; its web Stack notes (CSS custom properties, Playwright and axe) do not. Their stand-ins here:

- Tokens: `src/ui/tokens.ts`, read through `useColours()` in `src/ui/theme.ts`.
- Light and dark: `useColorScheme()` follows the phone. No in-app switch.
- Checks: the token contrast test on every push, and the emulator launch check, which dumps each screen's accessibility tree and screenshots it in light and dark at 720x1280 (`scripts/ci/launch-check.sh`, artifacts `launch-check-*`). It ends by checking the tab names at the largest system text and display size.

## Theme: one orange accent on greys

| Token               | Light             | Dark              | Used for                                  |
| ------------------- | ----------------- | ----------------- | ----------------------------------------- |
| `page`              | #F6F7F7           | #0A0A0A           | screen background                         |
| `surface`           | #FFFFFF           | #141416           | bars, lists, sheets, buttons              |
| `fg`                | #18181B           | #F4F4F5           | text                                      |
| `label`             | #52525B           | #A1A1AA           | labels, secondary text, tab labels        |
| `line`              | #E4E4E7           | #27272A           | hairline dividers (decoration only)       |
| `input`             | #71717A           | #71717A           | input and button borders                  |
| `tint`              | #F4F4F5           | #1C1C1F           | pressed rows, quiet chips                 |
| `primary`           | #C2410C           | #FB923C           | the primary button, the New button        |
| `primaryPressed`    | #9A3412           | #FDBA74           | the primary and New buttons while pressed |
| `primaryFg`         | #FFFFFF           | #0A0A0A           | text on `primary`                         |
| `brand`             | #C2410C           | #FB923C           | the Mhizha mark, step bars                |
| `sel`               | #FFEDD5           | #431407           | current tab pill, selected items          |
| `selFg`             | #9A3412           | #FED7AA           | text and icon on `sel`                    |
| `bad`               | #B91C1C           | #F87171           | errors, overdue amounts, Cancel           |
| `ring`              | #C2410C           | #FB923C           | focus                                     |
| `scrim`             | black 50%         | black 60%         | behind sheets                             |
| `toast` / `toastFg` | #18181B / #F4F4F5 | #F4F4F5 / #0A0A0A | the toast                                 |

Colour rules:

- Orange only on the primary button, the New button, the current tab, selected items, the mark, step bars and focus. Everything else is grey.
- Red only for errors, overdue amounts and Cancel, always with a second cue ("! " prefix, words).
- No warning or success colours. Notices are grey cards with a bold title; "Paid" is a word, with a "✓ " prefix.

## Shape, space, type

- Radius: `r` 8 (buttons, inputs, lists), `rL` 16 (sheets, the New button), `pill` 999 (chips, tab pill).
- Space: `s05` 2, `s1` 4, `s2` 8, `s3` 12, `s4` 16, `s6` 24, `s8` 32 (dp).
- Type (sp): `s` 14, `m` 16 (body), `l` 24 (step question), `xl` 32 (the big figure, weight 700). Line height 1.4 times. At most three sizes on a screen. System font (Roboto); PDF fonts are separate.
- Icons: 20 (`icon`), 24 in the tabs (`tabIcon`), 18 in buttons and rows (`iconS`); Lucide-style outline, stroke 2, round caps and joins. The mark is 22.
- Touch: every target at least 48x48 (`touch`). Amounts: tabular figures, weight 600, right-aligned.

## Shell (App shell)

- Top bar, min 56, `surface` with a bottom hairline. On Home: the Mhizha mark and name; on other tabs: the tab's name, 16/600. Settings gear at the right on every tab. Sub screens (Settings): back button left, title.
- Bottom tabs, always in this order: Home, Customers, Documents, Money. Each min 60, icon (24) in a 52x28 pill, 14 label in `label`. Each name stays on one line: it grows with the system text size only up to 1.3 times, and where that does not fit it shrinks to 80% at most (`tabName` in `src/ui/parts.tsx`); all other text grows in full. Current tab: `sel` pill, `selFg` icon and label, bold, and marked selected for screen readers.
- One New button above the tabs, right 16, min 52, radius 16, `primary`, plus icon and "New". What it offers depends on the tab (`newChoices` in `src/navigation.ts`), and its screen-reader label says so. Home and Documents: a sheet with Quotation, Invoice, Payment, Customer. Customers: the new Customer form, straight away. Money: no New button, until Money has actions of its own.
- The phone's back button: closes a sub screen, then goes to Home from another tab, then leaves the app.
- Light and dark follow the phone.

## Layouts

- Root tab screen: top bar, scrolling content padded 16 with 16 between groups, bottom padding clear of the New button (16 on Money, which has none), then the tabs.
- Empty state: centred bold title, then a `label` line saying what will appear and how it gets there ("Tap New to ..."). An action button only when it leads somewhere that is built.
- Sub screen: top bar with back, no tabs, no New button.
- Problem screen (unexpected errors, records that could not be opened or updated): focused, no top bar, tabs or New button. The mark and name, a 24/700 title saying what happened, a `label` line saying what to do, then Restart (primary) and Send a problem report.
- Problem report (from Settings, Help, and from Send a problem report on the problem screen or the check banner): a `label` line saying it holds no Customer details, Share the report (primary), then the whole file in a `surface` list box, 14, selectable, so the User reads it before sharing.
- Check banner (a check on open failed): at the top of every tab, `surface` with a 1px `bad` border, radius 8, padding 12; "! A check failed. Please send a problem report." 16/600 in `bad`, then a `label` line that work goes on. Tapping it opens the problem report.
- Bottom sheet: `scrim`, `surface`, top radius 16, padding 16, a bold title, then its list, then Close. Slides up (see Motion).
- Sheet with an action (More details): the title with a ✕ at its right, and the action (Done, primary) at the bottom instead of Close. A second page of a sheet has a back arrow before its title instead of the ✕.
- More details (`src/ui/MoreDetails.tsx`, every form): the optional fields sit behind one row just above the main button, styled as a list row with a chevron, "More details" 16/600. Empty: a 14 `label` line naming what's inside. Filled: one 14 `fg` line per filled group, at most 3, then "and N more", and a "Fewer details" link that folds it to "3 added" in `label` until the form opens again. A field left wrong marks the row "! Check Email" in `bad` with a `bad` border. Tapping opens a sheet titled "More details" with Done (or, on a form that is already a sheet, its second page); grey group headings only for groups such as Address. Done, ✕ and back keep the typing; the form's Save stores it. No label says "(optional)": open fields are required, those behind the row are not.
- List: `surface`, 1px `line` border, radius 8; rows min 56, padding 12, title 16/600, subtitle 14 `label`.
- Quick start and the App lock screen: focused, like the problem screen. The mark and name, an optional line or 48 `brand` icon above (Welcome's "Welcome to Mhizha", the restore arrow), a 24/700 title, a `label` line, any fields, then the actions, primary first. The screens: Welcome (Continue), Your name and number (Next), Restore from backup (Restore, Skip), Lock Mhizha? (only with a screen lock; Lock with my phone's lock, Not now), or Mhizha is locked (Unlock). The phone's back goes to the screen before.
- Step-by-step flows (Quotations, Invoices): a step bar (one 4dp `brand` segment per step, `line` for steps ahead), "Step n of N" in `label`, the step's one question 24/700, a `label` line, the fields; Back and Next (primary) in a `surface` foot with a top hairline. The lines step names its Customer and Job in a `label` line, as an Issued Document does, since the Job step may have been skipped. Make an Invoice on a Quotation opens at the check step, its lines filled in, with the steps before behind it.
- Record Payment from one Invoice (its screen, Home's Needs you, the Review) ticks only that Invoice and fills in what is left to pay. The amount follows what is ticked until the User types one, which is then never changed for them. From the Customer it ticks every open Invoice, with no amount.
- Forms (`src/ui/fields.tsx`, the one set of form parts: `TextField`, `Choice`, `Toggle`, `FieldGroup`; `DateField` is in `src/ui/forms.tsx`): text fields follow the Text field rule below (an error also thickens the border to 2). Choices are pills under a 14/600 label, like a text field (ticked and `sel` when chosen), with an error under them as for a text field; switches sit at the right of a min-56 row.
- Settings pages (Your business, Document numbers, Start date, Accounting period): sub screen with back, a `label` line, the same fields as in setup, then Save and a "✓ Saved" line read out to screen readers.
- Brand colour swatches show the Business's own colours (its data, not tokens), each a 36dp circle with an `input` border inside a 48dp target, the chosen one ringed in `fg`. A signature is shown on white, as on paper.
- Settings: sections with a 14/600 `label` heading over a list. A row that opens a sub screen ends in a `label` chevron.
- Text field: a 14/600 label above, an optional 14 `label` hint, then the input: min 48, radius 8, 1px `input` border, 3px `ring` border while typing. An error shows under it in `bad` with "! " and the border turns `bad`.
- Keyboard order (`useFormFocus` and `FormScroll` in `src/ui/forms.tsx`): each field's keyboard key says Next and goes to the field below; the last field's Done saves the form, or closes More details on its page. Where Save makes something that can't be undone (Issue, Refund, Cancel, Write off), Done only checks or puts the keyboard away. A Save with problems scrolls to the first field with one and focuses it. The focused field stays above the keyboard.
- Toast: `toast` on the page's bottom, radius 8, 16 text in `toastFg`, an optional action such as Undo at the right; read out by screen readers; gone after 5 s.
- Add from Price list (the lines step): a search field over the items, matching every word typed; the items on the most lines in the last 90 days first, then the rest by name.
- Price list (Settings > Documents and money): rows of name (16/600) with the price at the right (16/600, tabular) and "per day" under it; tap a row to change or delete it in a sheet; "Add an item" (primary) under the list.
- Section: a 14/600 `label` heading with an optional small button at its right, then its list or a `label` line saying what goes there.
- Small button: min 48, radius 8, 1px `input` border, `surface`, optional 18 icon, 16/600 text. For actions beside a heading (Add Job) and Call / WhatsApp.
- Choice: pills min 48, radius 999; the chosen one `sel` with a `brand` border, `selFg` bold text and a "✓ " prefix; read out as radio buttons.
- Date field: looks like a text field, shows the long date ("27 November 2026") or "Not set" in `label`, with a calendar icon; opens the phone's calendar.
- Customers tab: a search field (name or phone), then the Customers by name with their first Site and "Follow up due". "Show archived" appears once one is archived.
- Customer screen (sub screen): kind, the name at 24/700, Call and WhatsApp; then Follow up on, Jobs, Notes, Sites, Documents, Contact details, and Change details / Archive at the end. Documents starts with New Quotation and New Invoice (small buttons): with one open Job they open at the lines, otherwise at the Job step.
- Job screen (sub screen): Customer and Site, the title at 24/700, its status in words ("✓ Done. Work finished 20 November 2026."), Mark Job Done (primary) and Mark Job Dropped, or Open the Job again. Done asks for the date work finished in a sheet: today by default, no later day. Its Documents start with New Quotation and New Invoice, which open at the lines.
- Home: "Customers owe you" (32/700) is the one big figure. Under it the VAT notice (until Got it), the Open review card while a Review waits (a Notice: "Your October review is ready: 4 items", Open review; never a pop-up), then a "Needs you" section: a list of rows (follow-ups due, overdue Invoices, Quotations expired or waiting for an answer), each opening its Customer or Document; an overdue row ends in "! Overdue" in `bad`. Under each row's text sits its one main action as a small button, the same action as on the record's own screen: Mark follow-up done, Record Payment (overdue Invoice), Make a Revision (expired Quotation), Share PDF (Quotation waiting for an answer), Back up.
- Notice: a grey card (`surface`, 1px `line` border, radius 8, padding 12) with a bold 16/600 title, a 16 body line, then its buttons. No warning colour.
- Money tab: a Dates choice (This month, Last month, This year, Choose dates with From and To date fields), a panel with "Money received, <dates>" and the big figure (32/700), its split by money account and what was taken off in `label`; then "Invoiced sales in these dates", an "On <last day>" section (Customers owe you, Deposits you hold, Credit you hold, amounts right-aligned) and the "VAT limit" section (the notice once a level is reached, the 12-month total and what it means). Never profit or cash in hand. At the end, a "Review" section with one row that opens the Review at any time.
- Review (sub screen, "October review"): a `label` line with the dates and that nothing is locked, then one Notice-style card per item: its plain sentence (16) and its answers as small buttons, wrapping. Finished date and Write-off ask in a sheet; a plain answer shows a toast ("Kept: Still working."). Nothing left: a card "✓ Review finished on <date>". Before the first period ends: the empty state "No review yet" with the day it is ready.

## Motion

- Only the phone's own animations: sheets slide up in about 200 ms, and never take over 300. No animation library.
- Every tap shows at once (within about 100 ms): `tint` on rows, tabs and plain buttons, `primaryPressed` on the primary and New buttons, and a fade to 60% (`pressedOpacity`) on everything else, such as links, choices, switches and the toast's action. `Tappable` fades by default; one that is given its own pressed style does not.
- When the phone is set to reduce motion, nothing moves: sheets just show and forms jump to a field (`src/ui/motion.ts`).
- No spinner for saving to the phone's own database; it is done before one could show. Spinners are only for making a PDF preview, a Backup or a Restore.

## Words

A hard rule for every line the User reads. A `${…}` value counts as one word. `src/copy/words.test.ts` reads every lead and hint in the screens and in Help and fails on a lead over 12 words or a hint over 8. Loss warnings are listed in `src/copy/allowList.ts`, and checked to 20 words.

- Tone: natural, professional, the way a person would say it. Speak to the User as "you". No exaggeration, no over-promising, no filler. Glossary terms keep their capitals (Deposit, Credit, Receipt) only where they name the defined thing, and everyday uses take none (see the note on capitals in GLOSSARY.md); everyday words replace inside ones where they do the job ("Use US$50 of their Credit", not "applied"). Never say what Mhizha does inside, except in a loss warning.
- Leads: the grey line under a screen or sheet title. One sentence, at most 12 words, saying what the screen is for, and only where the title does not already say it. Most screens have none.
- Hints: at most 8 words, and only for an example (For example "Kitchen rewiring"), a format, or a limit the User would otherwise meet only as an error. A hint never repeats its label or explains how Mhizha works.
- Hints with numbers (Deposit to apply, Credit to apply, Discount share, Amount from this Payment): only the fact and its numbers ("US$200 Deposit held on QUO-0004."). The explanation goes to Help.
- Messages (empty states, toasts, sheet bodies): at most 12 words. Errors end "Try again, or send a problem report."
- Loss warnings: lines that stop records or money being lost (the backup password can't be recovered, Restore replaces what is on the phone, Cancel can't be undone). Up to two short sentences, at most 20 words, always on screen, never moved to Help. The Issue confirm lines of Quotations, Invoices and Refunds are loss warnings.
- How this works: a screen whose explanation moved to Help gets one small "How this works" link to its Help topic, instead of the explanation. The link (`src/help/HowThisWorks.tsx`) is 14/600 underlined `fg`, 48dp tall; its topic opens over the screen, which keeps its typing, and the screen's sheets hide until Back.

## Rule changes

- Titles shrink, then wrap (approved by the Owner, 2026-12-17, ticket R2-2): top bar titles use `shrinkThenWrap` (`src/ui/parts.tsx`). At large system text sizes they shrink to 80% of their size, which may fall below the type scale, then wrap to a second line, so they are never cut off.
- Tab names stay on one line (ticket 17): they grow only up to 1.3 times (see Shell), so at the largest text sizes they are smaller than other text. Where a name still does not fit they shrink to 80%, which may fall below the type scale, as for titles above.

Notes against the Should rules:

- Focus: every tappable thing is a `Tappable` (`src/ui/parts.tsx`), which draws a 3dp `ring` outline, offset 2, when a keyboard or switch gives it focus.
- Checks at 320/768/1280 px: phone only, portrait; checked at the baseline 720x1280 instead.
