// The Document fonts' files, loaded the first time a page is made. They are
// large (about 330 KB of text), so nothing imports them at app start; measuring
// text needs only their widths (fontWidths.ts).
import type { FontName } from '../setup/store';

/** One font's three weights, each as base64 WOFF2. */
export type FontFiles = Readonly<Record<400 | 600 | 700, string>>;

let files: Promise<Record<string, FontFiles>> | null = null;

/** The font's files, loading them on first use. */
export async function loadFontFiles(font: FontName): Promise<FontFiles> {
  files ??= import('./fontFiles').then((m) => m.FONT_FILES);
  const found = (await files)[font];
  if (!found) throw new Error(`No font files for ${font}`);
  return found;
}
