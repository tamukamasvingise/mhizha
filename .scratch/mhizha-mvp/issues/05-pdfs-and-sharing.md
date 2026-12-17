# 05: PDFs and sharing

**What to build:** A PDF can always be shared, carries a clear name, and making one doesn't slow the screen. See the [spec](../spec.md), PDF files.

- **R9-1:** `src/documents/screens/pdfFiles.ts`: when the PDF file is missing, make it again from the Issued Document's frozen copy, then share it.
- **R5-2:** in the same file, name a shared PDF from the Business, the Document type, its number and the Customer, made safe for file names.
- **2P-12:** `src/pdf/invoice.ts`: load the PDF fonts only when a PDF is made, not at start.
- **R7-2:** `src/pdf/files.ts:27`: the logo is read on the screen's thread for every PDF. Read it once, off that thread.
- **2P-4:** `src/setup/files.ts:13`: shrink the logo when it is picked, to the largest size a PDF prints. Shrink an existing large logo once, in an upgrade step or on first use.

**Blocked by:** none

**Branch:** build/mvp-05-pdfs-and-sharing

**Status:** done

- [x] A test deletes a PDF file, then shares it, and gets the same PDF
- [x] The shared file name has the Business, type, number and Customer
- [x] Fonts aren't loaded at app start
- [x] A picked 4,000 px logo is stored at the PDF size; PDFs look the same
- [x] Typecheck and all tests pass

## Comments

- 2P-4 (shrink the logo when picked) is not built: shrinking a picture on the phone needs an image module, and none is in the app. It needs a new dependency (Expo's own `expo-image-manipulator` is the likely one), which is not named in the ticket or spec, so the Owner is asked first. The box for it stays open.
- Sharing sends a copy of the kept PDF, under its full name, from the app's cache folder; the kept file keeps its plain name and place, so Backups and file records are unchanged.
- A re-made PDF keeps its file record's ID and gets the new checksum and size: the frozen copy prints the same pages, but the PDF's own bytes (its creation time) can differ.
- 2P-4 is built (see below).
- 2026-12-17: The Owner said yes to expo-image-manipulator (installed with `expo install`, ~58.0.16). A picked logo is kept with its longest side at most 680 px (the faint logo behind the page is 340 pt, at 2 px a point); `keepPicture` and `shrinkLargeLogo` in `src/setup/files.ts`, tested in `src/setup/logo.test.ts`. A logo kept large before is shrunk once, a few seconds after opening: the Business details get the smaller copy from that day, and the old file stays for earlier details. No database step was needed. The PDF draws the logo at most 135 by 45 pt (and the faint one at 340 pt), so at 680 px it prints the same.
