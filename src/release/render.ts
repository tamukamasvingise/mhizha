// The release notes and the GitHub Pages site (spec sections 2 and 14). Plain
// functions over data with no imports, so scripts/site.mjs and
// scripts/release-notes.mjs load this file straight from Node; the data
// (Help, the tokens, the checklist, what changed) is passed in, so the site
// and the app never differ.

export const REPO = "https://github.com/tamukamasvingise/mhizha";
/** Must equal SITE_URL in src/updates/site.ts (render.test.ts checks). */
export const SITE = "https://tamukamasvingise.github.io/mhizha/";
// One APK per CPU type (ticket 10). mhizha.apk is for 64-bit phones (arm64-v8a),
// most phones sold since about 2017, and is the main download: links to it
// keep working. mhizha-older-phones.apk is for 32-bit phones (armeabi-v7a).
export const DOWNLOAD_URL = `${REPO}/releases/latest/download/mhizha.apk`;
export const OLDER_PHONES_URL = `${REPO}/releases/latest/download/mhizha-older-phones.apk`;

type Topic = { id: string; title: string; steps: readonly string[] };
type Item = { title: string; check: string };

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** How a version reads to the User: 1.2.0 is "1.2". Same rule as the app. */
const short = (v: string) => (/^\d+\.\d+\.0$/.test(v) ? v.slice(0, -2) : v);

/** The version file the app's update check reads (src/updates/site.ts). */
export function versionFile(version: string): string {
  return `${JSON.stringify({ version })}\n`;
}

// ---------------------------------------------------------------- notes

const CHECKLIST_HEADING = "## Release checklist";
const box = (title: string) =>
  new RegExp(
    `^- \\[( |x|X)\\] \\*\\*${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\*\\*`,
    "m",
  );

export function releaseNotes(o: {
  version: string;
  notes: readonly string[];
  checklist: readonly Item[];
  checksum: string;
  olderChecksum?: string;
}): string {
  return [
    `## What changed in ${short(o.version)}`,
    "",
    ...o.notes.map((n) => `- ${n}`),
    "",
    "## Install",
    "",
    `Follow the install guide on ${SITE} first. An update installs over the old version and keeps your records: make a Backup before you install.`,
    "",
    ...(o.olderChecksum
      ? [
          "mhizha.apk is for most phones (64-bit, arm64-v8a). mhizha-older-phones.apk is for older phones (32-bit, armeabi-v7a) that cannot install it.",
          "",
          `SHA-256 of mhizha.apk: \`${o.checksum}\``,
          "",
          `SHA-256 of mhizha-older-phones.apk: \`${o.olderChecksum}\``,
        ]
      : [`SHA-256 of mhizha.apk: \`${o.checksum}\``]),
    "",
    `${CHECKLIST_HEADING} (Galaxy S22 Ultra)`,
    "",
    "Tick each box after checking it on the phone with this release’s mhizha.apk, then publish the release. The site and the update check in the app move to this version only once every box is ticked.",
    "",
    ...o.checklist.map((c) => `- [ ] **${c.title}**: ${c.check}`),
    "",
  ].join("\n");
}

/** The checklist items not ticked in a release's notes; a missing line counts as not ticked. */
export function uncheckedItems(
  body: string,
  checklist: readonly Item[],
): string[] {
  const at = body.indexOf(CHECKLIST_HEADING);
  if (at < 0) return ["the release checklist is missing"];
  const section = body.slice(at).replace(/\r\n/g, "\n");
  return checklist
    .filter((c) => !/^- \[[xX]\]/.test(section.match(box(c.title))?.[0] ?? ""))
    .map((c) => c.title);
}

/**
 * The boxes not ticked in a published release's own checklist (ticket 18): the
 * Site check judges a release by the checklist written into its notes, so a line
 * added to today's checklist later does not fail it.
 */
export function uncheckedOwnItems(body: string): string[] {
  const at = body.indexOf(CHECKLIST_HEADING);
  if (at < 0) return ["the release checklist is missing"];
  const lines = body.slice(at).replace(/\r\n/g, "\n").split("\n").slice(1);
  const end = lines.findIndex((l) => l.startsWith("#"));
  const boxes = (end < 0 ? lines : lines.slice(0, end))
    .map((l) => l.match(/^- \[( |x|X)\] \*\*(.+?)\*\*/))
    .filter((m) => m !== null);
  if (boxes.length === 0) return ["the release checklist has no boxes"];
  return boxes.filter((m) => m[1] === " ").map((m) => m[2]!);
}

// ---------------------------------------------------------------- site

type Colours = Record<string, string>;
export type SiteData = {
  /** The latest published release, or null before the first. */
  release: {
    version: string;
    checksum: string;
    /** mhizha-older-phones.apk's; missing for a release made before there was one. */ olderChecksum?: string;
  } | null;
  /** What changed in that release. */
  notes: readonly string[];
  tutorials: readonly Topic[];
  /** All Help topics; those not in `tutorials` show under Help. */
  help: readonly Topic[];
  tokens: {
    themes: { light: Colours; dark: Colours };
    space: Record<string, number>;
    radius: Record<string, number>;
    type: Record<string, number>;
    size: Record<string, number>;
  };
  /** Draws the Mhizha mark as an SVG (chevronSvg in src/brand/mark.ts); no colour leaves it to the CSS. */
  mark: (colour?: string) => string;
};

function vars(c: Colours): string {
  return Object.entries(c)
    .map(([k, v]) => `--${k}: ${v};`)
    .join(" ");
}

function css(t: SiteData["tokens"]): string {
  const px = (n: number) => `${n}px`;
  const sizes = Object.entries({
    ...prefix("space", t.space),
    ...prefix("radius", t.radius),
    ...prefix("type", t.type),
    ...prefix("size", t.size),
  })
    .map(([k, v]) => `--${k}: ${px(v)};`)
    .join(" ");
  // Everything below uses the variables; the values come from src/ui/tokens.ts.
  return `
:root { color-scheme: light dark; ${vars(t.themes.light)} ${sizes} }
@media (prefers-color-scheme: dark) { :root { ${vars(t.themes.dark)} } }
@media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--page); color: var(--fg); font: var(--type-m)/1.4 system-ui, Roboto, sans-serif; }
.wrap { max-width: 65ch; margin: 0 auto; padding: 0 var(--space-s4); }
.skip { position: absolute; left: var(--space-s4); top: calc(-1 * var(--space-s8) * 2); background: var(--surface); color: var(--fg); padding: var(--space-s3); border-radius: var(--radius-r); }
.skip:focus { top: var(--space-s2); }
a { color: var(--fg); text-underline-offset: 0.2em; }
a:focus-visible, .button:focus-visible { outline: var(--size-ring) solid var(--ring); outline-offset: var(--space-s05); }
header { background: var(--surface); border-bottom: var(--size-hairline) solid var(--line); }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-s2) var(--space-s4); min-height: var(--size-topBar); }
.name { display: inline-flex; align-items: center; gap: var(--space-s2); font-weight: 600; text-decoration: none; min-height: var(--size-touch); }
.name svg { stroke: var(--brand); }
nav ul { display: flex; flex-wrap: wrap; gap: 0 var(--space-s4); margin: 0; padding: 0; list-style: none; }
nav a { display: inline-flex; align-items: center; min-height: var(--size-touch); color: var(--label); }
h1 { font-size: var(--type-xl); line-height: 1.25; margin: var(--space-s8) 0 var(--space-s2); }
h2 { font-size: var(--type-l); line-height: 1.3; margin: 0 0 var(--space-s3); }
h3 { font-size: var(--type-m); margin: var(--space-s6) 0 var(--space-s2); }
p, ol, ul { margin: 0 0 var(--space-s3); }
li { margin-bottom: var(--space-s2); }
.lead, .quiet { color: var(--label); }
section { padding: var(--space-s8) 0 0; }
.steps { padding: 0; list-style: none; counter-reset: step; }
.steps > li { counter-increment: step; position: relative; padding: var(--space-s3) var(--space-s3) var(--space-s3) calc(var(--space-s8) + var(--space-s3)); background: var(--surface); border: var(--size-hairline) solid var(--line); border-radius: var(--radius-r); }
.steps > li::before { content: counter(step); position: absolute; left: var(--space-s3); top: var(--space-s3); width: var(--space-s6); height: var(--space-s6); border-radius: var(--radius-pill); background: var(--tint); text-align: center; font-weight: 600; line-height: var(--space-s6); }
.download { display: grid; gap: var(--space-s2); justify-items: start; margin-top: var(--space-s3); }
.button { display: inline-flex; align-items: center; min-height: var(--size-touch); padding: var(--space-s3) var(--space-s6); border-radius: var(--radius-r); background: var(--primary); color: var(--primaryFg); font-weight: 600; text-decoration: none; }
code { font-family: ui-monospace, monospace; font-size: var(--type-m); overflow-wrap: anywhere; }
footer { margin-top: var(--space-s8); padding: var(--space-s6) 0 var(--space-s8); border-top: var(--size-hairline) solid var(--line); color: var(--label); }
`;
}

function prefix(
  name: string,
  o: Record<string, number>,
): Record<string, number> {
  return Object.fromEntries(
    Object.entries(o).map(([k, v]) => [`${name}-${k}`, v]),
  );
}

function topic(t: Topic): string {
  return `<h3 id="${esc(t.id)}">${esc(t.title)}</h3>\n<ol>${t.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`;
}

function downloadStep(release: SiteData["release"]): string {
  if (!release) {
    return `<li><strong>Download Mhizha.</strong> The first version is not out yet. It will appear here, and on <a href="${REPO}/releases">the releases page</a>.</li>`;
  }
  const v = esc(short(release.version));
  const older = release.olderChecksum
    ? `
<p>If Android says the app does not work on your phone, download <a href="${OLDER_PHONES_URL}">the version for older phones</a> instead.</p>
<p class="quiet">SHA-256 checksum of the version for older phones: <code>${esc(release.olderChecksum)}</code></p>`
    : "";
  return `<li><strong>Download Mhizha.</strong> It is one file, mhizha.apk, for Android 10 or newer.
<div class="download"><a class="button" href="${DOWNLOAD_URL}">Download Mhizha ${v}</a>
<p class="quiet">Version ${v}. SHA-256 checksum: <code>${esc(release.checksum)}</code></p>${older}</div></li>`;
}

export function sitePage(d: SiteData): string {
  const tutorialIds = new Set(d.tutorials.map((t) => t.id));
  const more = d.help.filter((h) => !tutorialIds.has(h.id));
  const icon = `data:image/svg+xml,${encodeURIComponent(d.mark(d.tokens.themes.light.brand))}`;
  const changed =
    d.release && d.notes.length
      ? `<section id="changes" aria-labelledby="changes-h"><h2 id="changes-h">What changed in ${esc(short(d.release.version))}</h2><ul>${d.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></section>`
      : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mhizha: quotations and invoices on your phone</title>
<meta name="description" content="Free offline Android app for plumbers, builders, electricians and similar trades: Quotations, Invoices and Receipts.">
<link rel="icon" href="${icon}">
<style>${css(d.tokens)}</style>
</head>
<body>
<a class="skip" href="#main">Skip to the content</a>
<header><div class="wrap bar">
<a class="name" href="./">${d.mark()}Mhizha</a>
<nav aria-label="Main"><ul><li><a href="#install">Install</a></li><li><a href="#guides">Guides</a></li><li><a href="#help">Help</a></li></ul></nav>
</div></header>
<main id="main" class="wrap">
<h1>Mhizha</h1>
<p class="lead">Quotations, Invoices and Receipts for plumbers, builders, electricians and similar trades. It works offline on an Android phone, keeps your records on the phone and costs nothing.</p>
<section id="install" aria-labelledby="install-h">
<h2 id="install-h">Install Mhizha</h2>
<p>Mhizha is not on the Play Store, so Android asks you to allow it. Do these steps on your phone. An update installs the same way, over the old version, and keeps your records. Make a Backup first.</p>
<ol class="steps">
<li><strong>Turn Auto Blocker off.</strong> On a Samsung phone, open Settings, then Security and privacy, then Auto Blocker. Other phones skip this step.</li>
${downloadStep(d.release)}
<li><strong>Install it.</strong> Open the file you downloaded from your downloads. If Android asks, allow your browser to install apps, then tap Install.</li>
<li><strong>Open Mhizha once</strong> so it finishes installing. Your records stay on this phone.</li>
<li><strong>Turn Auto Blocker back on</strong> in the same place.</li>
</ol>
</section>
${changed}
<section id="guides" aria-labelledby="guides-h">
<h2 id="guides-h">Guides</h2>
<p class="quiet">The same guides are in the app, under Settings, Help and guides, and work offline.</p>
${d.tutorials.map(topic).join("\n")}
</section>
<section id="help" aria-labelledby="help-h">
<h2 id="help-h">Help</h2>
${more.map(topic).join("\n")}
</section>
</main>
<footer><div class="wrap">
<p>Mhizha is free software under the GPL-3.0. <a href="${REPO}">Source code and issues on GitHub</a>. The name Mhizha and its logo are not licensed.</p>
</div></footer>
</body>
</html>
`;
}
