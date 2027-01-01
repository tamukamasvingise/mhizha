// What the More details row says (spec: The more-details pattern). Every form
// puts its optional fields behind one row; this works out the row's lines from
// the form's groups of fields. Plain TypeScript, free of React.

/** One group of optional fields, in the order the sheet shows them. */
export type DetailGroup = {
  /** How the empty row names it, for example "email" or "first Site". */
  name: string;
  /** Its summary line once filled; empty while nothing in it is filled. */
  summary: string;
  /** Its fields: the key a problem is filed under, and the field's label. */
  fields: { key: string; label: string }[];
};

/** A group's summary: the prefix and the trimmed value ("Tax 12345"), or '' while the value is empty. */
export function summaryOf(prefix: string, value: string): string {
  const v = value.trim();
  return v ? `${prefix}${v}` : "";
}

const MAX_LINES = 3;

const filled = (groups: DetailGroup[]) =>
  groups.filter((g) => g.summary.trim() !== "");

/** The grey line under the row while nothing is filled: "Email, address, note". */
export function emptyLine(groups: DetailGroup[]): string {
  const line = groups.map((g) => g.name).join(", ");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** One line per filled group, at most three, then "and N more". Empty when nothing is filled. */
export function summaryLines(groups: DetailGroup[]): string[] {
  const lines = filled(groups).map((g) => g.summary.trim());
  if (lines.length <= MAX_LINES) return lines;
  return [...lines.slice(0, MAX_LINES), `and ${lines.length - MAX_LINES} more`];
}

/** The folded row's grey line: "3 added". */
export function addedLine(groups: DetailGroup[]): string {
  return `${filled(groups).length} added`;
}

/** The first field in the sheet with a problem, and what the row says about it ("Check Email"). */
export function rowProblem(
  groups: DetailGroup[],
  problems: Record<string, string>,
): { key: string; text: string } | null {
  for (const g of groups)
    for (const f of g.fields)
      if (problems[f.key]) return { key: f.key, text: `Check ${f.label}` };
  return null;
}

/** Only the problems that belong to fields in the sheet. */
export function sheetProblems(
  groups: DetailGroup[],
  problems: Record<string, string>,
): Record<string, string> {
  const keys = new Set(groups.flatMap((g) => g.fields.map((f) => f.key)));
  return Object.fromEntries(
    Object.entries(problems).filter(([k]) => keys.has(k)),
  );
}
