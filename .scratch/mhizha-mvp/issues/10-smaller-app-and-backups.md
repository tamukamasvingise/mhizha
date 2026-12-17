# 10: Smaller app and backups

**What to build:** A smaller download, and Backups that don't grow with every PDF. See the [spec](../spec.md), Download and Backups.

- **2P-5:** `.github/workflows/release.yml:138` builds one universal APK. Build one APK for each CPU type, with arm64-v8a as the main download, and update the site's download link. Google Play is out of scope.
- **3P-2:** `src/backup/index.ts:113` puts every PDF in the Backup. The Backup streams to a file; only each single file is read whole. Leave out PDF files that can be made again from frozen copies, and keep the logo and signature. Restore of an older Backup that still has PDFs keeps working.

**Blocked by:** 01

**Branch:** build/mvp-10-smaller-app-and-backups

**Status:** open

- [ ] The release workflow makes per-CPU APKs; the arm64 one is smaller than today's APK (sizes in notes)
- [ ] A Backup holds no PDF files; after Restore, sharing a Document makes its PDF again
- [x] Restoring a Backup made by v1.0.0 still works (test with the saved 1.0.0 sample database)
- [x] Typecheck and all tests pass

## Comments

- Per-CPU APKs: unticked until a real release runs; the release workflow can't run here. release.yml now builds `mhizha.apk` (arm64-v8a, the main download, so the site's Download button and existing links keep working) and `mhizha-older-phones.apk` (armeabi-v7a), signs and checks each for its one ABI, and prints both sizes in the "Sizes, checksums and notes" step. Copy those sizes here, against 1.0.0's `mhizha.apk`, after the first release. The site links the older-phones APK, with its checksum, only for releases that carry it. Its "about 40 MB" text is gone until the real size is known.
- No PDFs in a Backup: done and tested (`src/backup/backup.test.ts`). Left unticked because "sharing makes its PDF again after Restore" comes from ticket 05's `keptPdf` (build/mvp-05-pdfs-and-sharing), which is not in build/mvp yet. Tick this once 05 is merged. Its `pdfFiles.test.ts` covers making a missing PDF again.
- Restore of a v1.0.0 Backup: `restore.test.ts` builds a Backup the way 1.0.0 did (the saved `mhizha-1.0.0.db`, a signature and a PDF), restores it, upgrades it and puts both files back.
