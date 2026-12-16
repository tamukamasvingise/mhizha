# 10: Smaller app and backups

**What to build:** A smaller download, and Backups that don't grow with every PDF. See the [spec](../spec.md), Download and Backups.

- **2P-5:** `.github/workflows/release.yml:138` builds one universal APK. Build one APK for each CPU type, with arm64-v8a as the main download, and update the site's download link. Google Play is out of scope.
- **3P-2:** `src/backup/index.ts:113` puts every PDF in the Backup. The Backup streams to a file; only each single file is read whole. Leave out PDF files that can be made again from frozen copies, and keep the logo and signature. Restore of an older Backup that still has PDFs keeps working.

**Blocked by:** 01

**Branch:** build/mvp-10-smaller-app-and-backups

**Status:** open

- [ ] The release workflow makes per-CPU APKs; the arm64 one is smaller than today's APK (sizes in notes)
- [ ] A Backup holds no PDF files; after Restore, sharing a Document makes its PDF again
- [ ] Restoring a Backup made by v1.0.0 still works (test with the saved 1.0.0 sample database)
- [ ] Typecheck and all tests pass
