# 09: Signature at the first Issue

**What to build:** The "Draw your signature" sheet at the first Issue of any Document when none is drawn, and signature sections that print the signature, the User's name and position under each label. See the [spec](../../mhizha-ux/spec.md), The User.

**Blocked by:** 01

**Branch:** build/ux-09-signature-at-the-first-issue

**Status:** in review

- [x] First Issue with no signature opens the sheet, then Issues
- [x] Nothing Issues without a signature
- [x] Not asked again once drawn (in Settings › You or at an Issue)
- [x] Prepared by, Authorised signature, Received by, Issued by, Paid by: signature, name, position (left out when empty)
- [x] No phone or contact line in signature sections
- [x] An Issued Document keeps the name and signature it was issued with

## Comments

- Until the quick start (05) asks the User's own name, the signature drawn at the first Issue is kept with the Business's name and numbers standing in for the User, as the upgrade step does.
- Each Issued Document keeps its signer (name, position, signature file) in its frozen copy, so a CANCELLED copy made later still prints who signed at issue. Documents issued before this change print the User as they are now.
- The emulator scripts draw the signature at the first Issue (launch check: INV-0001 in light and dark; smoke run: QUO-0001).
