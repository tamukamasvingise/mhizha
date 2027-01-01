// PostToolUse hook on Edit, Write and MultiEdit. It formats the edited file
// with Prettier and lints it with ESLint, using the tools and config of the
// repo that owns the file, which need not be the session's folder (a repo
// added with --add-dir). A tool the repo lacks is skipped, with a note on
// stderr. Lint errors go back to the agent: exit 2, the errors on stderr.
// No type check per edit. Each tool's own bin script runs under this Node with
// no shell, so a file name holding % or & reaches the tool unchanged.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';

const CODE = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts', '.vue', '.svelte', '.astro']);

let file;
try {
  file = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path;
} catch {
  process.exit(0);
}
if (typeof file !== 'string' || !existsSync(file)) process.exit(0);

// The repo that owns the file: the nearest folder above it with a package.json.
function owner(start) {
  for (let dir = start; ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'package.json'))) return dir;
    if (dirname(dir) === dir) return null;
  }
}

const root = owner(dirname(file));
if (!root) process.exit(0);
const rel = relative(root, file);

// The tool's bin script, when the repo has the tool installed in node_modules,
// its own or a workspace root's up to the git root: the file its package.json
// "bin" names. null when it is not installed.
function binScript(tool) {
  for (let dir = root; ; dir = dirname(dir)) {
    const pkgDir = join(dir, 'node_modules', tool);
    const pkgFile = join(pkgDir, 'package.json');
    if (existsSync(pkgFile)) {
      try {
        const { bin } = JSON.parse(readFileSync(pkgFile, 'utf8'));
        const script = typeof bin === 'string' ? bin : bin?.[tool];
        if (script) return resolve(pkgDir, script);
      } catch {
        // An unreadable package.json counts as not installed.
      }
    }
    if (existsSync(join(dir, '.git')) || dirname(dir) === dir) return null;
  }
}

function run(tool, args) {
  const script = binScript(tool);
  if (!script) {
    console.error(`edit hook: ${tool} is not installed in ${root}, so it was skipped.`);
    return { status: 0, stdout: '', stderr: '' };
  }
  return spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8' });
}

const problems = [];
const format = run('prettier', ['--write', '--ignore-unknown', rel]);
if (format.status !== 0) problems.push(`prettier could not format ${rel}:\n${format.stdout}${format.stderr}`);
if (CODE.has(extname(file).toLowerCase())) {
  const lint = run('eslint', [rel]);
  if (lint.status !== 0) problems.push(`eslint found problems in ${rel}:\n${lint.stdout}${lint.stderr}`);
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(2);
}
