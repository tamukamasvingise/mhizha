// The words test's reader: finds the leads and hints in a screen's source so
// the copy rules in DESIGN-SYSTEM.md ("Words") can be checked. Test only; the
// app never imports it.

import ts from "typescript";

export type LineKind = "lead" | "hint";
/** Most words in a lead and in a hint; a loss warning may run to LOSS_WARNING_LIMIT. */
export const LIMITS: Record<LineKind, number> = { lead: 12, hint: 8 };
export const LOSS_WARNING_LIMIT = 20;

export type Line = {
  file: string;
  line: number;
  kind: LineKind;
  text: string;
  words: number;
};

/** Words a person reads: a `${…}` value counts as one, marks such as "·" or "+" as none. */
export function countWords(text: string): number {
  return text
    .replace(/\$\{[^}]*\}/g, " x ")
    .split(/\s+/)
    .filter((t) => /[\p{L}\p{N}]/u.test(t)).length;
}

const VALUE = "${…}";
const HINT_PROPS = new Set(["hint", "subtitle", "sub"]);

/** What a name holding copy holds: `hint`, `subtitle` and `sub` are hints; `lead`, `LEADS`, `PAGE_LEADS` are leads. */
function kindOfName(name: string): LineKind | null {
  if (
    HINT_PROPS.has(name) ||
    (/hints?$/i.test(name) && name !== "accessibilityHint")
  )
    return "hint";
  if (/leads?$/i.test(name)) return "lead";
  return null;
}

const ENTITIES: Record<string, string> = {
  quot: '"',
  apos: "'",
  amp: "&",
  lt: "<",
  gt: ">",
};
const decode = (s: string) =>
  s.replace(/&(quot|apos|amp|lt|gt);/g, (_, e: string) => ENTITIES[e]!);
const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

function unwrap(e: ts.Expression): ts.Expression {
  while (
    ts.isParenthesizedExpression(e) ||
    ts.isAsExpression(e) ||
    ts.isSatisfiesExpression(e)
  )
    e = e.expression;
  return e;
}

/** Every text an expression can show, or [] when it shows no written words (a call, a number). */
function texts(e: ts.Expression): string[] {
  e = unwrap(e);
  if (
    e.kind === ts.SyntaxKind.NullKeyword ||
    (ts.isIdentifier(e) && e.text === "undefined")
  )
    return [""];
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e))
    return [e.text];
  if (ts.isTemplateExpression(e))
    return [
      e.head.text + e.templateSpans.map((s) => VALUE + s.literal.text).join(""),
    ];
  if (ts.isConditionalExpression(e))
    return [...texts(e.whenTrue), ...texts(e.whenFalse)];
  if (ts.isBinaryExpression(e)) {
    const op = e.operatorToken.kind;
    if (op === ts.SyntaxKind.AmpersandAmpersandToken) return texts(e.right);
    if (
      op === ts.SyntaxKind.BarBarToken ||
      op === ts.SyntaxKind.QuestionQuestionToken
    )
      return [...texts(e.left), ...texts(e.right)];
  }
  if (ts.isObjectLiteralExpression(e))
    return e.properties.flatMap((p) =>
      ts.isPropertyAssignment(p) ? texts(p.initializer) : [],
    );
  return [];
}

const MOST_CHOICES = 64;

/** Every text a run of JSX children can show: a value is `${…}`, each branch of a choice its own line. */
function childTexts(children: readonly ts.JsxChild[]): string[] {
  let out = [""];
  for (const child of children) {
    let parts: string[];
    if (ts.isJsxText(child))
      parts = [child.containsOnlyTriviaWhiteSpaces ? "" : decode(child.text)];
    else if (ts.isJsxElement(child)) parts = childTexts(child.children);
    else if (ts.isJsxExpression(child)) {
      const e = child.expression;
      parts = !e ? [""] : texts(e);
      if (!parts.length) parts = [VALUE];
    } else parts = [""];
    out = out.flatMap((a) => parts.map((b) => a + b)).slice(0, MOST_CHOICES);
  }
  return out;
}

const tagName = (e: ts.JsxElement) => e.openingElement.tagName.getText();

function styleOf(e: ts.JsxElement): string {
  const style = e.openingElement.attributes.properties.find(
    (p) => ts.isJsxAttribute(p) && p.name.getText() === "style",
  );
  return style && ts.isJsxAttribute(style) && style.initializer
    ? style.initializer.getText()
    : "";
}

/** The nearest JSX element around this one, past choices and fragments. */
function parentElement(node: ts.Node): ts.JsxElement | undefined {
  for (let p = node.parent; p; p = p.parent) if (ts.isJsxElement(p)) return p;
  return undefined;
}

/** A lead is written in a `Lead`, in grey (`c.label`), or as the line under a sheet title. */
function isLeadText(e: ts.JsxElement): boolean {
  const tag = tagName(e);
  if (tag === "Lead") return true;
  if (tag !== "Text") return false;
  const parent = parentElement(e);
  return (
    /\.label\b/.test(styleOf(e)) ||
    (parent !== undefined && tagName(parent) === "Sheet")
  );
}

export function readLines(source: string, file: string): Line[] {
  const sf = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.TSX,
  );
  const lines: Line[] = [];
  const add = (node: ts.Node, kind: LineKind, found: string[]) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    for (const raw of found) {
      const text = tidy(raw);
      if (text) lines.push({ file, line, kind, text, words: countWords(text) });
    }
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) && isLeadText(node)) {
      add(node, "lead", childTexts(node.children));
      return;
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      const kind = kindOfName(node.name.text);
      if (kind) add(node, kind, texts(node.initializer));
    }
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name)) {
      const kind = kindOfName(node.name.text);
      if (kind) add(node, kind, texts(node.initializer));
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isIdentifier(node.left)
    ) {
      const kind = kindOfName(node.left.text);
      if (kind) add(node, kind, texts(node.right));
    }
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name)) {
      const kind = kindOfName(node.name.text);
      const init = node.initializer;
      if (kind && init) {
        if (ts.isStringLiteral(init)) add(node, kind, [decode(init.text)]);
        else if (ts.isJsxExpression(init) && init.expression)
          add(node, kind, texts(init.expression));
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return lines;
}

/** Every piece of written text in a source: string literals, template parts and JSX text, tidied. */
export function readTexts(
  source: string,
  file: string,
): { file: string; line: number; text: string }[] {
  const sf = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.TSX,
  );
  const out: { file: string; line: number; text: string }[] = [];
  const visit = (node: ts.Node) => {
    let text: string | null = null;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      text = node.text;
    else if (ts.isJsxText(node)) text = decode(node.text);
    else if (
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    )
      text = node.text;
    if (text !== null && tidy(text))
      out.push({
        file,
        line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
        text: tidy(text),
      });
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

/**
 * Everyday words written with a capital mid-sentence. A GLOSSARY term keeps its
 * capital where it names the defined thing, and a button keeps its name ("tap
 * Issue", "Mark Accepted"); the same word used in its everyday sense does not.
 */
export const EVERYDAY_CAPITALS: readonly RegExp[] = [
  // total and subtotal are everyday words, not GLOSSARY terms.
  /(?<=\S )(?:Sub)?Total\b/,
  // accepted describes a Quotation; only the status a User marks keeps the capital.
  /(?<!\b(?:[Mm]ark|[Mm]ark it|marked|Undo)) Accepted\b/,
  // issue, issued and restore as verbs.
  /\b(?:you|been|have|has|be|can|to) Issued?\b/,
  /\bRestore (?:your|it|them)\b/,
];

/** The everyday capitals in a line of copy, or none. */
export const everydayCapitals = (text: string): string[] =>
  EVERYDAY_CAPITALS.flatMap((re) => {
    const m = re.exec(text);
    return m ? [m[0].trim()] : [];
  });
