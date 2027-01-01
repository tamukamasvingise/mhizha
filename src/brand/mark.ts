// Mhizha's one mark: the chevron (spec, The mark). Every drawing of it comes
// from here: the in-app Mark, the site's mark and favicon, and the launcher,
// themed, notification and splash images (scripts/icons.mjs). Plain
// TypeScript, so the app, the site and Node all read the same numbers.

/** The chevron on Android's 108-unit adaptive icon grid: one rounded line. */
export const CHEVRON = {
  points: [
    [33, 70],
    [54, 34],
    [75, 70],
  ] as const,
  width: 12,
};

/**
 * The chevron as the mark beside "Mhizha" (in-app and on the site): the same
 * shape, from the launcher's 66-unit centre square onto the 24-unit icon grid,
 * drawn stroke 2 with round caps and joins like the other icons.
 */
export const MARK = {
  viewBox: "0 0 24 24",
  points: CHEVRON.points
    .map(([x, y]) =>
      [x, y].map((n) => Math.round(((n - 21) / 66) * 24 * 100) / 100),
    )
    .map(([x, y]) => `${x},${y}`)
    .join(" "),
  width: 2,
};

/** The mark as an SVG. Without a colour the page's CSS sets the stroke. */
export function chevronSvg(colour?: string, px = 22): string {
  const stroke = colour ? ` stroke="${colour}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${MARK.viewBox}" fill="none" aria-hidden="true"><polyline points="${MARK.points}" stroke-width="${MARK.width}" stroke-linecap="round" stroke-linejoin="round"${stroke}/></svg>`;
}
