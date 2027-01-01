import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lossWarnings } from "./allowList";
import {
  countWords,
  everydayCapitals,
  LIMITS,
  LOSS_WARNING_LIMIT,
  readLines,
  readTexts,
  type Line,
} from "./lines";

// The words test: every lead and hint in the screens and in Help keeps to the
// copy rules in DESIGN-SYSTEM.md ("Words").

const appLines: Line[] = readdirSync("src", {
  recursive: true,
  encoding: "utf8",
})
  .map((f) => f.replace(/\\/g, "/"))
  .filter(
    (f) =>
      /\.tsx?$/.test(f) && !f.endsWith(".test.ts") && !f.startsWith("copy/"),
  )
  .flatMap((f) => readLines(readFileSync(join("src", f), "utf8"), `src/${f}`));

const allowed = new Set(lossWarnings);
const tooLong = (l: Line) => l.words > LIMITS[l.kind];
const show = (l: Line) =>
  `${l.file}:${l.line} ${l.kind} of ${l.words} words: ${l.text}`;

describe("The words test", () => {
  it("reads the leads and hints of the screens and of Help", () => {
    const read = (kind: Line["kind"]) =>
      new Set(appLines.filter((l) => l.kind === kind).map((l) => l.file));
    expect([...read("lead")]).toEqual(
      expect.arrayContaining([
        "src/help/HelpScreen.tsx",
        "src/setup/screens/SettingsPages.tsx",
        "src/documents/screens/InvoiceSteps.tsx",
      ]),
    );
    expect([...read("hint")]).toEqual(
      expect.arrayContaining([
        "src/setup/screens/forms.tsx",
        "src/payments/screens/PaymentScreen.tsx",
      ]),
    );
    expect(appLines.filter((l) => l.kind === "hint").length).toBeGreaterThan(
      50,
    );
  });

  it("keeps every lead to 12 words and every hint to 8, but loss warnings", () => {
    expect(
      appLines.filter((l) => tooLong(l) && !allowed.has(l.text)).map(show),
    ).toEqual([]);
  });

  it("keeps every loss warning to 20 words", () => {
    expect(
      appLines
        .filter(
          (l) => lossWarnings.includes(l.text) && l.words > LOSS_WARNING_LIMIT,
        )
        .map(show),
    ).toEqual([]);
  });

  it("lists only lines that are still too long", () => {
    const stillLong = new Set(appLines.filter(tooLong).map((l) => l.text));
    expect([...allowed].filter((t) => !stillLong.has(t))).toEqual([]);
  });
});

describe("Capitals", () => {
  const copy = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((f) => f.replace(/\\/g, "/"))
    .filter(
      (f) =>
        /\.tsx?$/.test(f) && !f.endsWith(".test.ts") && !f.startsWith("copy/"),
    )
    .flatMap((f) =>
      readTexts(readFileSync(join("src", f), "utf8"), `src/${f}`),
    );

  it("gives everyday words no capital mid-sentence", () => {
    const found = copy.flatMap((t) =>
      everydayCapitals(t.text).map(
        (w) => `${t.file}:${t.line} "${w}" in: ${t.text}`,
      ),
    );
    expect(found).toEqual([]);
  });

  it("keeps the capital where a GLOSSARY term or a button is named", () => {
    expect(everydayCapitals("Tap Issue, then share the PDF.")).toEqual([]);
    expect(
      everydayCapitals("Mark it Accepted first. Then the Draft Invoice opens."),
    ).toEqual([]);
    expect(
      everydayCapitals(
        "After a Restore, enter the last number of each type you issued.",
      ),
    ).toEqual([]);
    expect(everydayCapitals("Undo Accepted?")).toEqual([]);
  });

  it("finds the everyday uses", () => {
    expect(
      everydayCapitals("The Deposit asked can’t be more than the Total."),
    ).toEqual(["Total"]);
    expect(everydayCapitals("Pick one of their Accepted Quotations.")).toEqual([
      "Accepted",
    ]);
    expect(everydayCapitals("Until you Issue it, it is a Draft.")).toEqual([
      "you Issue",
    ]);
    expect(everydayCapitals("Invoices have been Issued.")).toEqual([
      "been Issued",
    ]);
    expect(
      everydayCapitals("Install the new build and Restore your Backup."),
    ).toEqual(["Restore your"]);
  });
});

const texts = (source: string, kind: "lead" | "hint") =>
  readLines(source, "Screen.tsx")
    .filter((l) => l.kind === kind)
    .map((l) => l.text);

describe("Reading leads", () => {
  it("reads lead props, lead variables and the lead tables", () => {
    const source = `
      const PAGE_LEADS: Record<Page, string> = { start: 'The day your records in Mhizha begin.', period: \`Ends in \${month}.\` };
      let lead: string | undefined;
      lead = fixed ? 'It is for the Job of its Quotation.' : null;
      const leadTime = 'Two weeks from the order date';
      <StepHead question="Who is it for?" lead="Pick the Customer." />`;
    expect(texts(source, "lead")).toEqual([
      "The day your records in Mhizha begin.",
      "Ends in ${…}.",
      "It is for the Job of its Quotation.",
      "Pick the Customer.",
    ]);
  });

  it("reads the grey line under a title and the line under a sheet title, values as ${…}", () => {
    const source = `
      <>
        <Lead>
          Its name starts with "Mhizha backup".
        </Lead>
        <Text style={[parts.small, { color: c.label }]}>
          It is kept as Credit for {name}, and suggested{' '}
          {later ? 'later' : 'now'}.
        </Text>
        <Sheet title="Issue it?" onClose={close}>
          <Text style={[parts.body, { color: c.fg }]}>{\`\${customer} will owe you \${total}.\`}</Text>
          {quotation ? <Text style={parts.body}>Nobody owes anything yet.</Text> : null}
          <Button label="Issue" onPress={issue} />
        </Sheet>
      </>`;
    expect(texts(source, "lead")).toEqual([
      'Its name starts with "Mhizha backup".',
      "It is kept as Credit for ${…}, and suggested later.",
      "It is kept as Credit for ${…}, and suggested now.",
      "${…} will owe you ${…}.",
      "Nobody owes anything yet.",
    ]);
  });
});

describe("Reading hints", () => {
  it("reads every hint and row subtitle, each branch of a choice, values as ${…}", () => {
    const source = `
      <>
        <TextField label="Footer line" hint="For example &quot;Plumbing&quot;" />
        <TextField label="Date" hint={reentry ? \`The date on their copy, \${from} to \${to}\` : 'Today or an earlier day'} />
        <Row title="Help" subtitle={'Quotations, Invoices, Payments'} accessibilityHint="Opens Help" />
        <Row title="Total" subtitle={formatUsd(total)} />
      </>`;
    expect(texts(source, "hint")).toEqual([
      'For example "Plumbing"',
      "The date on their copy, ${…} to ${…}",
      "Today or an earlier day",
      "Quotations, Invoices, Payments",
    ]);
  });

  it("leaves out other grey text and plain props", () => {
    expect(
      readLines(
        "<Text style={[parts.body, { color: c.fg }]}>Customers owe you a great deal of money today</Text>",
        "A.tsx",
      ),
    ).toEqual([]);
  });

  it("says where each line is", () => {
    const [line] = readLines(
      '\n\n<TextField hint="Fixed once you issue the first one." />',
      "src/a/B.tsx",
    );
    expect(line).toEqual({
      file: "src/a/B.tsx",
      line: 3,
      kind: "hint",
      text: "Fixed once you issue the first one.",
      words: 7,
    });
  });
});

describe("Counting words", () => {
  it("counts the words a person reads, a ${…} value as one and marks as none", () => {
    expect(countWords("Printed on your Documents.")).toBe(4);
    expect(countWords("${…} Deposit held on ${…}. + How this works")).toBe(8);
    expect(countWords("Payments · Refunds — US$200")).toBe(3);
  });
});
