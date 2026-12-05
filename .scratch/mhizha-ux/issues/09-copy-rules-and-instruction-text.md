# Copy rules and instruction text

Label: wayfinder:grilling
Type: grilling
Status: resolved
Blocked by: 01

## Question

What are the rules for instruction text across the app (most words in a lead line or hint, when a hint is shown at all, tone), and which of the current lines are cut, shortened or moved to Help? The audit lists every line over 12 words.

## Answer

Settled with the owner, 2026-12-05. Already settled elsewhere and not asked again: the setup wizard's leads lose their wizard (The quick start screen, Finishing setup later) and only need shortening for where each item is now set; "(optional)" has left every label (The more-details pattern).

1. **Tone.** Natural, professional language, the way a person would say it: no exaggeration, no over-promising, no filler words. Speak to the user as "you". Glossary terms keep their capitals (Deposit, Credit, Receipt); inside words such as "applied", "held" and "re-entered" give way to everyday ones where those do the job ("Use US$50 of their Credit"). Never say what Mhizha does inside, except in a loss warning.
2. **Leads.** The grey line under a screen or sheet title: one sentence, at most 12 words, saying what the screen is for, and only where the title does not already say it. Most screens have none.
3. **Hints.** At most 8 words, and only for an example ('For example "Kitchen rewiring"'), a format, or a limit the user would otherwise only meet as an error. A hint never repeats its label or explains how Mhizha works.
4. **Hints with numbers.** Deposit to apply, Credit to apply, Discount share and Amount from this Payment keep only the fact and its numbers ("US$200 Deposit held on QUO-0004."); the explanation goes to Help.
5. **Loss warnings.** Lines that stop records or money being lost (the backup password cannot be recovered, Restore replaces what is on the phone, Cancel cannot be undone) may run to two short sentences, at most 20 words, and always stay on screen.
6. **How this works.** A screen that loses an explanation gets one small "How this works" link to its Help topic: Deposit and Credit, Discount share, entering a Document again after a restore, Opening balances, Start date, sales before the Start date. Help gains the topics it lacks.
7. **The eight setup leads**, for where each is now set:
   - Payment details: "Printed on your Invoices so customers know how to pay."
   - Signature: "Draw it once. It goes on your Documents."
   - Document numbers: "Carry on from your last numbers, if you have them."
   - Start date: "The day your records in Mhizha begin."
   - Opening balances: "Money customers owed you, or you held for them, at the start."
   - Sales before the Start date: "Your sales each month for the last year, for the VAT limit."
   - App lock: "So nobody holding your phone can open your records."
   - Logo and colours: "Your logo, colour and font on your Documents."
8. **The other long lines** (audit §4) are sorted by these rules: shortened to 12 words, cut to the fact (4), or kept as a loss warning (5). Their new wording goes in the spec as a before-and-after table, reviewed once with the spec.
9. **Where the rules live.** A "Words" section in DESIGN-SYSTEM.md, a hard rule. A test fails when a lead is over 12 words or a hint over 8, with an allow-list for loss warnings. GLOSSARY.md keeps only the domain's terms (what a Deposit or Credit is); how to write is a design rule, so it is not put there.
