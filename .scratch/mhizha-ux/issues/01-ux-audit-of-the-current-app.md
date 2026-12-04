# UX audit of the current app

Label: wayfinder:task
Type: task
Status: resolved

## Question

Walk every screen of build/v1 against the ui-standards skill and DESIGN-SYSTEM.md, using the launch-check screenshots and the code. For the common jobs (first open to the first Invoice sent; a new Customer; recording a Payment; a Quotation to an Invoice), count the screens, taps, fields and words of instruction. List every place where optional information is shown or forced, every instruction over 12 words, and every step that could be dropped or deferred. Record the findings as a file in this effort, linked from the answer. Findings only, no decisions.

## Answer

Done. Findings: [UX audit of build/v1](../audit/ux-audit-build-v1.md).

- The fastest path from first open to sharing a first Invoice is about 18 screens or sheets and 22 taps, with at least 60 fields seen; only 4 are needed (Business name, Customer name, one line, Job title).
- The setup wizard is 10–11 screens; only the Business name is required, and every later step has a default or can be done later.
- A new Customer shows 13 fields, 12 of them optional, including Province and Country.
- Recording a Payment and turning a Quotation into an Invoice are already short (3–4 taps).
- About 45 lines of instruction run over 12 words; the setup leads (up to 40 words) and the Deposit and Credit hints are the longest.
- Some optional fields are not marked optional (Business address, bank account fields).
