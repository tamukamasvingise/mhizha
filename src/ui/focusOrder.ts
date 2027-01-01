// Where focus goes on a form (spec: Quicker forms). A form lists its fields in
// the order they sit on screen, keyed as its problems are ("name", "phones.0",
// "address.city"). Next on the keyboard goes down that list; the last field's
// Done saves; Save with problems lands on the highest field with one.

/** The field after `from` that is on screen, or null if `from` is the last (its Done saves). */
export function nextField(
  order: readonly string[],
  from: string,
  shown: (key: string) => boolean = () => true,
): string | null {
  const i = order.indexOf(from);
  if (i < 0) return null;
  return order.slice(i + 1).find(shown) ?? null;
}

/** The highest field on the form with a problem, or null if none of its fields has one. */
export function firstProblem(
  order: readonly string[],
  problems: Record<string, string>,
): string | null {
  return order.find((k) => problems[k] !== undefined) ?? null;
}

/**
 * Where to scroll so a field from `top` to `bottom` (in the form's own
 * coordinates) shows inside the visible part, `height` tall and scrolled to
 * `offset`, with `margin` clear around it. Null if it already shows.
 */
export function keepInView({
  top,
  bottom,
  offset,
  height,
  margin,
}: {
  top: number;
  bottom: number;
  offset: number;
  height: number;
  margin: number;
}): number | null {
  const above = top - margin < offset;
  const below = bottom + margin > offset + height;
  if (above || (below && bottom - top + 2 * margin > height))
    return Math.max(0, top - margin);
  if (below) return bottom + margin - height;
  return null;
}
