// Draws Mhizha's app images into a folder (spec, The mark): the chevron from
// src/brand/mark.ts in the tokens' colours. Run `pnpm icons` after changing the
// mark or its colours; src/brand/icons.test.ts fails while assets/ is stale.
// Usage: node scripts/icons.mjs [<out folder>, default assets]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CHEVRON } from "../src/brand/mark.ts";
import { drawLine, writePng } from "../src/brand/png.ts";
import { themes } from "../src/ui/tokens.ts";

const out = process.argv[2] ?? "assets";
// White, the colour of text on the orange.
const WHITE = themes.light.primaryFg;
// The launcher plate is the light brand orange on every home screen.
const PLATE = themes.light.brand;

const images = {
  // Legacy launcher icon: the white chevron on the flat plate.
  "icon.png": { px: 1024, ink: WHITE, plate: PLATE },
  // Adaptive icon foreground; its background is the plate colour (app.config.js).
  "android-icon-foreground.png": { px: 1024, ink: WHITE },
  // Themed icon and the reminder's small icon: Android uses only the alpha.
  "android-icon-monochrome.png": { px: 1024, ink: WHITE },
  // Splash, 288dp at xxxhdpi: brand on the page colour (plugins/splash.js).
  "splash-icon.png": { px: 1152, ink: themes.light.brand },
  "splash-icon-dark.png": { px: 1152, ink: themes.dark.brand },
};

mkdirSync(out, { recursive: true });
for (const [name, look] of Object.entries(images))
  writeFileSync(join(out, name), writePng(drawLine(CHEVRON, look)));
console.log(`Drew ${Object.keys(images).length} images in ${out}`);
