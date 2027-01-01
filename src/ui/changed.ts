// Whether a form now holds something other than what it opened with, so Back
// asks "Discard your changes?" before throwing it away. Plain TypeScript, free
// of React. Text is compared without the spaces around it, and sets by what
// is in them.

export function changed(start: unknown, now: unknown): boolean {
  return !same(start, now);
}

function same(a: unknown, b: unknown): boolean {
  if (typeof a === "string" && typeof b === "string")
    return a.trim() === b.trim();
  if (a instanceof Set && b instanceof Set)
    return a.size === b.size && [...a].every((x) => b.has(x));
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (
    a &&
    b &&
    typeof a === "object" &&
    typeof b === "object" &&
    !Array.isArray(a) &&
    !Array.isArray(b)
  ) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((k) =>
      same(
        (a as Record<string, unknown>)[k],
        (b as Record<string, unknown>)[k],
      ),
    );
  }
  return Object.is(a, b);
}
