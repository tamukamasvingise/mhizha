import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Spec point 2: top-level modules under src/ import in one direction only,
// lowest first: core → db → ledger → numbers and people → documents →
// payments and opening → corrections → review → screens and shell.
// Tests are left out: a test may reach up to build what it needs.

const src = join(dirname(fileURLToPath(import.meta.url)), '..');

// Imports that still close a cycle, allowed for now, and why each stays.
const allowed: Record<string, string> = {
  'screens -> shell': 'One layer: the shell holds the screens, and the screens read the records and open pages through it.',
  'review -> shell': "Each fix names the page it opens (shell's Sub). Stays until navigation is reshaped (ticket 10).",
  'setup -> opening': "Setup's screens sit at the top of setup, not in setup/screens. Tickets 03 and 07 are changing them; move them after.",
  'setup -> screens': "Setup's screens sit at the top of setup, not in setup/screens. Tickets 03 and 07 are changing them; move them after.",
  'setup -> shell': "Setup's screens sit at the top of setup, not in setup/screens. Tickets 03 and 07 are changing them; move them after.",
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    if (!/\.tsx?$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name)) return [];
    return [path];
  });
}

/**
 * `documents/print.ts` → `documents`; a file straight under src is its own
 * module. Every module's `screens/` folder belongs to the screens layer.
 */
function moduleOf(path: string): string {
  const [first, second] = relative(src, path).split(sep);
  if (second === 'screens') return 'screens';
  return first!.replace(/\.tsx?$/, '');
}

function importsOf(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  const specifiers = [...text.matchAll(/(?:\bfrom|\bimport|\bimport\(|\brequire\()\s*['"]([^'"]+)['"]/g)].map((m) => m[1]!);
  return specifiers.filter((s) => s === '.' || s === '..' || s.startsWith('./') || s.startsWith('../'));
}

function moduleGraph(): Map<string, Set<string>> {
  const graph = new Map<string, Set<string>>();
  for (const file of sourceFiles(src)) {
    const from = moduleOf(file);
    const edges = graph.get(from) ?? new Set<string>();
    graph.set(from, edges);
    for (const specifier of importsOf(file)) {
      const target = join(dirname(file), specifier);
      if (relative(src, target).startsWith('..')) continue;
      const to = moduleOf(target);
      if (to !== from) edges.add(to);
    }
  }
  return graph;
}

/** Groups of more than one module that import each other, through any path (Tarjan). */
function cycles(graph: Map<string, Set<string>>): string[][] {
  let index = 0;
  const indexOf = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const groups: string[][] = [];

  const visit = (node: string) => {
    indexOf.set(node, index);
    low.set(node, index);
    index += 1;
    stack.push(node);
    onStack.add(node);
    for (const next of graph.get(node) ?? []) {
      if (!indexOf.has(next)) {
        visit(next);
        low.set(node, Math.min(low.get(node)!, low.get(next)!));
      } else if (onStack.has(next)) {
        low.set(node, Math.min(low.get(node)!, indexOf.get(next)!));
      }
    }
    if (low.get(node) === indexOf.get(node)) {
      const group: string[] = [];
      let member: string;
      do {
        member = stack.pop()!;
        onStack.delete(member);
        group.push(member);
      } while (member !== node);
      if (group.length > 1) groups.push(group.sort());
    }
  };

  for (const node of [...graph.keys()].sort()) if (!indexOf.has(node)) visit(node);
  return groups.sort((a, b) => a[0]!.localeCompare(b[0]!));
}

/** The imports inside each group, as "from -> to". */
function importsWithin(graph: Map<string, Set<string>>, group: string[]): string[] {
  return group.flatMap((from) => [...(graph.get(from) ?? [])].filter((to) => group.includes(to)).map((to) => `${from} -> ${to}`));
}

function without(graph: Map<string, Set<string>>, edges: string[]): Map<string, Set<string>> {
  return new Map([...graph].map(([from, tos]) => [from, new Set([...tos].filter((to) => !edges.includes(`${from} -> ${to}`)))]));
}

describe('top-level modules under src', () => {
  const graph = moduleGraph();

  it('import in one direction, apart from the imports allowed for now', () => {
    const left = without(graph, Object.keys(allowed));
    expect(cycles(left).map((group) => importsWithin(left, group))).toEqual([]);
  });

  it('allow only imports that still close a cycle', () => {
    const closing = cycles(graph).flatMap((group) => importsWithin(graph, group));
    expect(Object.keys(allowed).filter((edge) => !closing.includes(edge))).toEqual([]);
  });

  it('keep the shared ui free of features: it imports only core, dates and brand', () => {
    expect([...(graph.get('ui') ?? [])].sort()).toEqual(['brand', 'core', 'dates']);
  });
});
