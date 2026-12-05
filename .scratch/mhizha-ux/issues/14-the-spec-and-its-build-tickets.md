# The spec and its build tickets

Label: wayfinder:grilling
Type: grilling
Status: claimed
Blocked by: 01, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 13

## Question

How do the decisions on this map become one spec with build tickets for implement-spec: what the spec covers and leaves out, how the work is cut into tickets and in what order (which can run side by side), and what the launch check and smoke run must prove afresh once the forms are shorter?

## Answer

Draft, settled with the owner 2026-12-05; waiting for the owner's final yes.

1. **Spec and tickets.** This map continues; it is not restarted. Its destination is a spec plus build tickets, written like v1: `.scratch/mhizha-ux/spec.md` (one section per decision, each linking its ticket) and build tickets in `.scratch/mhizha-ux-build/issues/`. The last build ticket updates the v1 spec's look, setup and Customers sections so it describes the app as shipped.
2. **Build tickets, in this order** (blocked by in brackets): 00 Fix the Android 10 launch check failure on PR #1 (none; first, before any other); 01 Data changes; 02 App icon and mark; 03 More details; 04 Copy rules in DESIGN-SYSTEM.md with the word-count test (01 to 04 blocked only by 00); 05 Quick start (01); 06 Finishing setup later and the new Settings groups (01, 05); 07 Address and phone fields with Suburb suggestions (01, 03); 08 Shorter Document forms (03); 09 Signature at the first Issue (01); 10 Shortened lines and Help, from the Shortened lines and Help topics table (04 to 09); 11 Launch check, smoke run and v1 spec update (all).
3. **What the emulator checks prove again, on Android 10 and 16:** the quick start reaches Home with Restore offered; a new install reaches a shared Invoice PDF with at most 4 typed fields (a hard check); the Finish setting up card shows and goes when hidden; More details opens and a filled field shows as a summary; a Suburb suggests its Town; a phone tag prints on the PDF; the signature is asked at the first Issue; no Expo template image is left in the APK; Backup, Restore, Deposits, Credit, Cancel and Write-off as today; every changed screen screenshotted light and dark.
4. **One pull request per ticket.** Each build ticket gets its own branch `build/ux-NN-<slug>` from build/v1 and its own pull request into build/v1, tested on its own by CI (tests, APK, launch check on both emulators). The owner reviews and merges each one alone. A ticket starts only after the tickets blocking it are merged, from build/v1 as it then stands; before asking for review it takes in build/v1's latest. build/v1 stays the one branch carried to main by PR #1, where the smoke run also runs, and v1.0.0 is tagged after that. No separate build/fast-start branch (this replaces the owner's earlier yes to one).
5. **CI never cancels running work** (done on build/v1, 3256129): a branch with a pull request runs through the pull request only, so a commit runs once, not twice; a newer commit waits for the running one to finish instead of cancelling it; changes to `.scratch/` or Markdown alone start no run, so planning commits disturb nothing; prototype and research branches start no run unless run by hand. Before, every push cancelled the run in progress on the same branch, and each build/v1 commit ran twice (push and pull request).
6. **Why GitHub** (v1 spec, Build route; Signing and delivery): zero budget and a public GPL repo; GitHub Actions is free for public repos, builds the APK without Expo's paid cloud builds, runs the Android 10 and 16 emulators that stand in for the baseline phone, and holds the signing key as a secret; Releases and Pages deliver the APK.
