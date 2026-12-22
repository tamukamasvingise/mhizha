# 10: Smaller app and backups

**What to build:** A smaller download, and Backups that don't grow with every PDF. See the [spec](../spec.md), Download and Backups.

- **2P-5:** `.github/workflows/release.yml:138` builds one universal APK. Build one APK for each CPU type, with arm64-v8a as the main download, and update the site's download link. Google Play is out of scope.
- **3P-2:** `src/backup/index.ts:113` puts every PDF in the Backup. The Backup streams to a file; only each single file is read whole. Leave out PDF files that can be made again from frozen copies, and keep the logo and signature. Restore of an older Backup that still has PDFs keeps working.

**Blocked by:** 01

**Branch:** build/mvp-10-smaller-app-and-backups

**Status:** done

- [x] The release workflow makes per-CPU APKs; the arm64 one is smaller than today's APK (sizes in notes)
- [x] A Backup holds no PDF files; after Restore, sharing a Document makes its PDF again
- [x] Restoring a Backup made by v1.0.0 still works (test with the saved 1.0.0 sample database)
- [x] Typecheck and all tests pass

## Comments

- Per-CPU APKs: unticked until a real release runs; the release workflow can't run here. release.yml now builds `mhizha.apk` (arm64-v8a, the main download, so the site's Download button and existing links keep working) and `mhizha-older-phones.apk` (armeabi-v7a), signs and checks each for its one ABI, and prints both sizes in the "Sizes, checksums and notes" step. Copy those sizes here, against 1.0.0's `mhizha.apk`, after the first release. The site links the older-phones APK, with its checksum, only for releases that carry it. Its "about 40 MB" text is gone until the real size is known.
- No PDFs in a Backup: `src/backup/backup.test.ts` checks what a Backup holds; `src/backup/restoreShare.test.ts` backs up, restores on a new phone and shares, and the PDF is made again from the frozen copy (ticket 05's `keptPdf`), the same as before.
- Restore of a v1.0.0 Backup: `restore.test.ts` builds a Backup the way 1.0.0 did (the saved `mhizha-1.0.0.db`, a signature and a PDF), restores it, upgrades it and puts both files back.
- 2026-12-22: Sizes from the published 1.1.0 release (run 50600162258): `mhizha.apk` (arm64-v8a) 31,422,266 bytes (31.4 MB), against 1.0.0's `mhizha.apk` 45,534,514 bytes (45.5 MB), about 31% smaller. `mhizha-older-phones.apk` (armeabi-v7a) 25,327,458 bytes (25.3 MB). First box ticked.
