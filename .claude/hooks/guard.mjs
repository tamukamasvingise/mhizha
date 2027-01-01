#!/usr/bin/env node
// The guard: a PreToolUse hook for the Bash and PowerShell tools.
// It reads the hook input (JSON) on stdin and exits 2, with the reason on
// stderr, when the command is on the Blocks list; Claude Code then refuses
// the call and shows Claude the reason. Anything else exits 0.
//
// Blocks: destructive git; every force-push; pushes to main, master or HEAD
// (a repo's first push excepted); recursive deletes; reading .env and other
// secret files; ways around the git hooks; every merge route but one, and
// writes on GitHub to main (its ref, its name, its files), branch protection
// and rulesets; every write to the GitHub API outside gh api; gh aliases.
// Allows one merge: `gh api -X PUT repos/<owner>/<repo>/pulls/<number>/merge`
// with -f sha=<the full commit ID>, at most -f merge_method, commit_title and
// --jq besides, and no env prefix, wrapper, pipe or command substitution (#37),
// and only when merge-check.mjs, next to this file, finds the pull request open
// at that commit with its checks green (#56).
// Allows two pushes: `git push [-u] [-q] origin <current branch>` when the
// current branch is a ticket branch (<issue>-<slug>, e.g. 42-add-login), and
// `git push -u origin main` while the remote has no branches yet. Unquoted
// redirects (> f, 2>&1) don't change a push, and after `git checkout <branch>
// &&` (or git switch) the push is judged on that branch.
// Allows one kind of recursive delete: of named paths inside the session's
// scratchpad (<temp>/claude/<hash>/<session id>/scratchpad), with no globs,
// braces, $VARs or xargs, whose real paths stay inside it and aren't links.
//
// It guards against accidents and is not a security wall: a command hidden
// in a script file, or built at run time, gets past it. Known gaps are listed
// in Home's enforcement map. Every repo commits a copy in .claude/hooks/; the
// source is kept in Home, so change it there. Node only, so one file runs on
// Windows and in the cloud.

import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, realpathSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, posix, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mergeCheck } from './merge-check.mjs';

export const TICKET_BRANCH = /^\d+-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PROTECTED = new Set(['main', 'master', 'head']);

// ---------- tokenizing ----------

// Splits a command line into segments (simple commands) of tokens, for both
// bash and PowerShell. Quotes group words; ; & | && || newlines and
// brackets end a segment. Heredoc and here-string bodies are text, not
// commands: they are left out of the segments and returned in out.bodies,
// and out.text is the line without them. Each segment carries seg.quoted
// (per token: was any of it quoted), seg.sep (what ended it, such as && or ;)
// and seg.brace (a { or } touched one of its words, as in brace expansion).
export function segments(line) {
  const out = [];
  out.bodies = [];
  const cuts = [];
  const pending = []; // heredocs whose bodies start at the next newline
  const newSeg = () => Object.assign([], { quoted: [], brace: false });
  let seg = newSeg();
  let tok = null;
  let quoted = false;
  const endTok = () => { if (tok !== null) { seg.push(tok); seg.quoted.push(quoted); tok = null; quoted = false; } };
  const endSeg = (sep) => { endTok(); if (seg.length) { seg.sep = sep; out.push(seg); } seg = newSeg(); };
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '\n' && pending.length) {
      // Read each pending heredoc body, up to its delimiter line.
      endSeg(c);
      let pos = i + 1;
      let resume = i;
      for (const { delim, dash } of pending) {
        const start = pos;
        let end = -1;
        while (pos < line.length) {
          const nl = line.indexOf('\n', pos);
          const lineEnd = nl === -1 ? line.length : nl;
          let text = line.slice(pos, lineEnd).replace(/\r$/, '');
          if (dash) text = text.replace(/^\t+/, '');
          if (text === delim) { end = pos; pos = lineEnd; break; }
          pos = lineEnd + 1;
        }
        if (end === -1) break; // no delimiter: read the rest as commands
        out.bodies.push(line.slice(start, end));
        cuts.push([start, pos]);
        resume = pos; // the newline after this delimiter line
        pos++;
      }
      pending.length = 0;
      i = resume - 1; // the loop's i++ lands on that newline
      continue;
    }
    if (c === '<' && line[i + 1] === '<' && line[i + 2] !== '<') {
      // A bash heredoc: <<WORD, <<-WORD, <<'WORD' or <<"WORD".
      endTok();
      let j = i + 2;
      const dash = line[j] === '-';
      if (dash) j++;
      while (line[j] === ' ' || line[j] === '\t') j++;
      let delim = '';
      for (; j < line.length && !/[\s;&|()<>]/.test(line[j]); j++) {
        const q = line[j];
        if (q === "'" || q === '"') {
          const k = line.indexOf(q, j + 1);
          const e = k === -1 ? line.length : k;
          delim += line.slice(j + 1, e);
          j = e;
        } else if (q !== '\\') delim += q;
      }
      if (/^[A-Za-z_][\w-]*$/.test(delim)) pending.push({ delim, dash });
      i = j - 1;
      continue;
    }
    const here = c === '@' && /^(['"])[ \t]*\r?\n/.exec(line.slice(i + 1));
    const hereEnd = here ? line.indexOf(`\n${here[1]}@`, i + 1) : -1;
    if (hereEnd !== -1) {
      // A PowerShell here-string: @' ... '@ or @" ... "@, closed at a line start.
      const start = line.indexOf('\n', i) + 1;
      out.bodies.push(line.slice(start, hereEnd));
      cuts.push([i, hereEnd + 3]);
      tok = tok ?? '';
      quoted = true;
      i = hereEnd + 2;
      continue;
    }
    if (c === "'") {
      const j = line.indexOf("'", i + 1);
      const end = j === -1 ? line.length : j;
      tok = (tok ?? '') + line.slice(i + 1, end);
      quoted = true;
      i = end;
    } else if (c === '"') {
      let s = '';
      let j = i + 1;
      for (; j < line.length && line[j] !== '"'; j++) {
        if (line[j] === '\\' && (line[j + 1] === '"' || line[j + 1] === '\\')) j++;
        else if (line[j] === '`' && line[j + 1] === '"') j++;
        s += line[j];
      }
      tok = (tok ?? '') + s;
      quoted = true;
      i = j;
    } else if (c === '&' && tok !== null && /[<>]$/.test(tok) && /[\d-]/.test(line[i + 1] ?? '')) {
      tok += c; // a stream merge such as 2>&1 stays one token; it ends no command
    } else if ((c === '{' && tok?.endsWith('/')) || (c === '}' && tok !== null && tok.split('{').length > tok.split('}').length)) {
      // A gh placeholder in a path, such as repos/{owner}/{repo}, stays in its word.
      tok += c;
      seg.brace = true;
    } else if (c === '{' || c === '}') {
      if (tok !== null || !/^[\s;&|()]?$/.test(line[i + 1] ?? '')) seg.brace = true;
      endSeg(c);
    } else if ((c === '&' || c === '|') && line[i + 1] === c) {
      endSeg(c + c);
      i++;
    } else if (c === ';' || c === '&' || c === '|' || c === '\n' || c === '\r' || c === '(' || c === ')') {
      endSeg(c);
    } else if (c === ' ' || c === '\t') {
      endTok();
    } else {
      tok = (tok ?? '') + c;
    }
  }
  endSeg(null);
  let text = '';
  let from = 0;
  for (const [s, e] of cuts) { text += line.slice(from, s); from = e; }
  out.text = text + line.slice(from);
  return out;
}

const WRAPPERS = new Set(['sudo', 'command', 'env', 'exec', 'nohup', 'time', 'builtin', 'xargs', 'npx', 'dlx']);

function commandName(tok) {
  return tok.split(/[\\/]/).pop().toLowerCase().replace(/\.(exe|cmd|bat|ps1)$/, '');
}

// A stream merge (2>&1, >&2, *>&1): it writes no file, so it is no argument.
const STREAM_MERGE = /^(\d|\*)?[<>]&(\d|-)$/;

// Drops stream merges, leading NAME=value assignments and wrapper words such
// as sudo. The result keeps the quoted flag of each token it keeps.
function stripPrefix(raw) {
  const q = raw.quoted ?? [];
  const keep = raw.map((_, k) => k).filter((k) => q[k] || !STREAM_MERGE.test(raw[k]));
  let i = 0;
  while (i < keep.length) {
    const t = raw[keep[i]];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) { i++; continue; }
    const n = commandName(t);
    if (WRAPPERS.has(n) || ((n === 'pnpm' || n === 'yarn') && raw[keep[i + 1]] === 'dlx')) { i++; continue; }
    break;
  }
  const idx = keep.slice(i);
  return Object.assign(idx.map((k) => raw[k]), { quoted: idx.map((k) => Boolean(q[k])) });
}

// ---------- whole-line checks ----------

const HOOKS_PATH = /core\.hookspath/i;
const HOOKS_PATH_WHY = 'it changes core.hooksPath, which switches off the git hooks.';

function lineChecks(line) {
  if (/husky['"]?\s*(=|,|\s)\s*['"]?0(?![\w.])/i.test(line) || /HUSKY_SKIP_HOOKS/i.test(line)) {
    return "it sets HUSKY=0, Husky's off switch for the git hooks.";
  }
  // GitHub API URLs: every merge through one is blocked, and every write,
  // whatever the path, since a split, quoted or built URL can't be read.
  for (const m of line.matchAll(/api\.github\.com(?::\d+)?([^\s'"]*)/gi)) {
    if (MERGE_ENDPOINT.test(apiPath(m[1]))) return `it calls a GitHub merge endpoint outside gh. ${PLAIN_MERGE_HINT}`;
  }
  if (/api\.github\.com|github\.[^\s'"/]*\/api\b/i.test(line) && lineWrites(line)) {
    return `it writes to the GitHub API outside gh api; only reads (GET, HEAD) are allowed there. ${PLAIN_MERGE_HINT}`;
  }
  return null;
}

// ---------- secret files ----------

const SECRET_NAMES = new Set(['.netrc', '_netrc', '.npmrc', '.pypirc', '.git-credentials', 'credentials.json', 'id_rsa', 'id_dsa', 'id_ecdsa', 'id_ed25519']);

export function isSecretPath(piece) {
  const base = piece.split(/[\\/]/).pop().toLowerCase();
  if (!base) return false;
  if (/^\.env/.test(base)) return !/\.(example|sample|template|dist)$/.test(base);
  if (SECRET_NAMES.has(base)) return true;
  if (/\.(pem|key|p12|pfx|jks|keystore)$/.test(base)) return true;
  if (/(^|[\\/])\.aws[\\/]credentials$/i.test(piece)) return true;
  return false;
}

// Values of these options are prose (commit messages, PR text), not paths.
const PROSE_OPTS = new Set(['-m', '--message', '--title', '-t', '--body', '-b', '--subject']);

function secretCheck(args) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (PROSE_OPTS.has(a)) { i++; continue; }
    if (/^--(message|title|body|subject)=/.test(a) || /^-m./.test(a)) continue;
    for (const piece of a.split(/[\s=,]+/)) {
      if (isSecretPath(piece)) return `it names a secret file (${piece}). Agents never read .env or key files.`;
    }
  }
  return null;
}

// ---------- recursive deletes ----------

const PS_PARAMS = ['force', 'path', 'literalpath', 'filter', 'include', 'exclude', 'confirm', 'whatif', 'credential', 'stream', 'verbose', 'debug', 'erroraction', 'warningaction', 'informationaction'];
const DELETERS = new Set(['rm', 'remove-item', 'ri', 'del', 'erase', 'rd', 'rmdir']);

function isRecurseFlag(a) {
  const t = a.replace(/:\$?true$/i, '');
  if (/^--recursive$/i.test(t) || /^\/s$/i.test(t)) return true;
  if (!/^-[a-z]+$/i.test(t)) return false;
  const name = t.slice(1).toLowerCase();
  if ('recurse'.startsWith(name)) return true; // -r, -rec, -Recurse
  if (PS_PARAMS.some((p) => p.startsWith(name))) return false; // -f, -Force, -Path
  return /[rR]/.test(name); // a bash cluster such as -rf, -fR
}

// True when the path is inside this session's scratchpad, Claude Code's
// <temp>/claude/<project hash>/<session id>/scratchpad (not the folder itself).
// Anything the shell would expand ($VAR, ~, a , list, a glob, braces) is not
// judged. Where the path exists, its real path must lie inside the
// scratchpad's real path, and it must not itself be a link or junction.
function inScratchpad(p, cwd, session) {
  if (typeof session !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(session)) return false;
  if (!p || /[$%`,*?[\]{}]/.test(p) || p.startsWith('~')) return false;
  const d = fromGitBash(p);
  const abs = isAbsolute(d) ? resolve(d) : resolve(cwd, d);
  const rel = relative(resolve(tmpdir(), 'claude'), abs);
  if (!rel || isAbsolute(rel)) return false;
  const parts = rel.split(sep);
  const name = process.platform === 'win32' ? parts[2]?.toLowerCase() : parts[2];
  if (!(parts.length >= 4 && parts[0] !== '..' && parts[1] === session && name === 'scratchpad' && !parts.slice(3).includes('..'))) return false;
  return realInside(abs, resolve(tmpdir(), 'claude', ...parts.slice(0, 3)));
}

// True when abs is not a link or junction and, following links, the part of
// it that exists really lies inside root.
function realInside(abs, root) {
  const stat = (x) => lstatSync(x, { throwIfNoEntry: false });
  if (!stat(root)) return true; // nothing there yet, so no link to follow
  if (stat(abs)?.isSymbolicLink()) return false;
  let p = abs;
  const tail = [];
  while (!stat(p)) { tail.unshift(basename(p)); p = dirname(p); }
  try {
    const rel = relative(realpathSync(root), join(realpathSync(p), ...tail));
    return Boolean(rel) && !isAbsolute(rel) && rel.split(sep)[0] !== '..';
  } catch { return false; }
}

// The paths a recursive rm or Remove-Item names, or null when they can't be read.
const DELETE_OPTS_WITH_VALUE = /^-(filter|include|exclude|credential|stream|erroraction|warningaction|informationaction)$/i;
function deleteTargets(args) {
  const targets = [];
  let rest = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (rest) { targets.push(a); continue; }
    if (a === '--') { rest = true; continue; }
    if (/^-(path|literalpath)$/i.test(a)) { if (i + 1 >= args.length) return null; targets.push(args[++i]); continue; }
    if (DELETE_OPTS_WITH_VALUE.test(a)) { i++; continue; }
    if (/^-[^:]+:/.test(a) && !/:\$?(true|false)$/i.test(a)) return null; // -Path:x
    if (a.startsWith('-') || /^\/[sq]$/i.test(a)) continue;
    targets.push(a);
  }
  return targets;
}

function deleteCheck(name, args, cwd, session, fedByXargs = false, braced = false) {
  const why = 'it is a recursive delete.';
  if (DELETERS.has(name) && args.some(isRecurseFlag)) {
    // Allowed only inside the session's scratchpad, never fed paths by xargs
    // and never with brace expansion.
    const targets = fedByXargs || braced ? null : deleteTargets(args);
    if (targets?.length && targets.every((t) => inScratchpad(t, cwd, session))) return null;
    return why;
  }
  if (name === 'find' && args.includes('-delete')) return why;
  if (name === 'rimraf' || args.some((a) => commandName(a) === 'rimraf')) return why;
  return null;
}

// ---------- git ----------

const GIT_OPTS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env', '--super-prefix']);

function parseGit(args, cwd) {
  let dir = cwd;
  let i = 0;
  for (; i < args.length; i++) {
    const a = args[i];
    if (a === '-C') { const d = args[++i] ?? ''; dir = isAbsolute(d) ? d : resolve(dir, d); continue; }
    if (GIT_OPTS_WITH_VALUE.has(a)) { i++; continue; }
    if (a.startsWith('-')) continue;
    break;
  }
  return { dir, sub: (args[i] ?? '').toLowerCase(), rest: args.slice(i + 1) };
}

// Short-option clusters such as -fd or -anm (not long options).
function cluster(a) { return /^-[A-Za-z]+$/.test(a) ? a.slice(1) : ''; }
function hasShort(args, ch, stopAt = '') {
  for (const a of args) {
    if (a === '--') break;
    const c = cluster(a);
    for (const x of c) { if (x === ch) return true; if (stopAt.includes(x)) break; }
  }
  return false;
}
function hasLong(args, ...names) {
  return args.some((a) => names.some((n) => a === n || a.startsWith(n + '=')));
}

// Options that name a new branch, per subcommand; checkout's -t/--track is
// read as taking a value too.
const NEW_BRANCH = { checkout: ['-b', '--orphan'], switch: ['-c', '--create', '--orphan'] };
const CHECKOUT_OPTS_WITH_VALUE = [...NEW_BRANCH.checkout, '-t', '--track'];

function checkoutDiscards(rest, dir) {
  if (rest.includes('--')) return true;
  if (hasLong(rest, '--force', '--ours', '--theirs', '--patch') || hasShort(rest, 'f') || hasShort(rest, 'B') || hasShort(rest, 'p')) return true;
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (CHECKOUT_OPTS_WITH_VALUE.includes(a)) { i++; continue; }
    if (a.startsWith('-')) continue;
    if (a === '.' || a.startsWith(':/') || /[*?]/.test(a)) return true;
    if (existsSync(join(dir, a))) return true; // a path, not a branch
  }
  return false;
}

// `git config` that only reads: --get*, --list, `get`/`list`, or a key alone.
const CONFIG_WRITES = /^(--(unset|unset-all|add|replace-all|rename-section|remove-section|edit)|-e)(=|$)/;
const CONFIG_OPTS_WITH_VALUE = new Set(['-f', '--file', '--blob', '--type', '--default', '--comment']);
function configReadOnly(args) {
  const { sub, rest } = parseGit(args, '.');
  if (sub !== 'config') return false;
  const before = args.slice(0, args.length - rest.length - 1);
  if (HOOKS_PATH.test(before.join(' '))) return false; // git -c core.hooksPath=... config
  if (rest.some((a) => CONFIG_WRITES.test(a))) return false;
  if (rest.some((a) => /^--(get|get-all|get-regexp|get-urlmatch|list)$/.test(a) || a === '-l')) return true;
  const pos = [];
  for (let k = 0; k < rest.length; k++) {
    if (CONFIG_OPTS_WITH_VALUE.has(rest[k])) { k++; continue; }
    if (!rest[k].startsWith('-')) pos.push(rest[k]);
  }
  if (pos[0] === 'get' || pos[0] === 'list') return true;
  return pos.length === 1 && pos[0] !== 'set' && pos[0] !== 'unset';
}

function restoreDiscards(rest) {
  const staged = hasLong(rest, '--staged') || hasShort(rest, 'S', 's');
  const worktree = hasLong(rest, '--worktree') || hasShort(rest, 'W', 's');
  return !staged || worktree;
}

function gitCheck(args, cwd, git) {
  const { dir, sub, rest } = parseGit(args, cwd);
  if (rest.includes('--no-verify')) return 'it skips the git hooks (--no-verify).';
  switch (sub) {
    case 'commit':
      if (hasShort(rest, 'n', 'mFcCtSu')) return 'it skips the git hooks (git commit -n).';
      return null;
    case 'reset':
      if (hasLong(rest, '--hard')) return 'git reset --hard discards work.';
      return null;
    case 'clean':
      if (hasLong(rest, '--force') || hasShort(rest, 'f')) return 'git clean -f deletes untracked files.';
      return null;
    case 'branch': {
      const del = hasLong(rest, '--delete') || hasShort(rest, 'd');
      const force = hasLong(rest, '--force') || hasShort(rest, 'f');
      if (hasShort(rest, 'D') || (del && force)) return 'git branch -D deletes a branch that may hold unmerged work.';
      return null;
    }
    case 'checkout':
      if (checkoutDiscards(rest, dir)) return 'this git checkout can discard work (paths, ., --, -f or -B).';
      return null;
    case 'restore':
      if (restoreDiscards(rest)) return 'git restore discards changes in the working tree (only --staged is allowed).';
      return null;
    case 'switch':
      if (hasLong(rest, '--discard-changes', '--force') || hasShort(rest, 'f') || hasShort(rest, 'C')) return 'this git switch can discard work.';
      return null;
    case 'push':
      return pushCheck(rest, dir, git);
    default:
      return null;
  }
}

// Output redirects (> f, >>f, 2> f, *> f): where the output goes, not what
// the command does. Only an unquoted token is a redirect: '2>' is an argument.
function dropRedirects(args, quoted) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (!quoted[i] && /^(\d|\*)?>>?$/.test(args[i])) { i++; continue; }
    if (!quoted[i] && /^(\d|\*)?>>?./.test(args[i])) continue;
    out.push(args[i]);
  }
  return out;
}

function pushCheck(rest, dir, git) {
  const forceLike = rest.some((a) => /^--(force|force-with-lease|force-if-includes|mirror)(=|$)/.test(a)) || hasShort(rest, 'f') || rest.some((a) => a.startsWith('+') || /\s\+/.test(a));
  if (forceLike) return 'it is a force-push. Force-pushes are never allowed, --force-with-lease included.';
  let upstream = false;
  const pos = [];
  for (const a of rest) {
    if (a === '-u' || a === '--set-upstream') { upstream = true; continue; }
    if (a === '-q' || a === '--quiet') continue; // changes only the output
    if (a.startsWith('-')) return `git push ${a} is not one of the allowed pushes: git push -u origin <ticket branch>, or a repo's first push.`;
    pos.push(a);
  }
  if (pos.length !== 2) return 'only `git push [-u] origin <current branch>` is allowed; name the remote and the branch.';
  const [remote, ref] = pos;
  if (remote !== 'origin') return 'pushes go to origin only.';
  const target = ref.includes(':') ? ref.split(':').pop() : ref;
  if (PROTECTED.has(target.toLowerCase()) || /^refs\/heads\/(main|master)$/i.test(target)) {
    if (ref === 'main' && upstream) {
      const branches = git.remoteBranches(dir, remote);
      if (branches === 0) return null; // the repo's first push
      if (branches === null) return 'could not read the remote, so the first-push rule cannot be checked.';
    }
    return `pushes to ${target} are blocked; push a ticket branch and open a PR. A repo's first push (git push -u origin main) is allowed only while the remote has no branches.`;
  }
  if (ref.includes(':')) return 'push the current branch by name only, with no refspec.';
  const current = git.currentBranch(dir);
  if (ref !== current) return `only the current branch (${current ?? 'unknown'}) may be pushed.`;
  if (!TICKET_BRANCH.test(current)) return `branch ${current} is not a ticket branch; name it <issue>-<slug>, like 42-add-login.`;
  return null;
}

// ---------- gh ----------

// The owner decided on 2026-12-23 that Claude may merge a PR it reviewed after
// the repo's checks passed (#37). Only the shape in the hint passes, and only
// when merge-check.mjs then finds nothing wrong on GitHub (#56). Every other
// merge route, and every way around GitHub's rules on main, stays blocked.
const PLAIN_MERGE_HINT = 'The one allowed merge is `gh api -X PUT repos/<owner>/<repo>/pulls/<number>/merge` with -f sha=<the full 40-character ID of its latest commit>, only -f merge_method=merge|squash|rebase, -f commit_title= and --jq besides, and no env prefix, wrapper, pipe or command substitution.';
const RULES_WHY = "it changes main, branch protection or a ruleset on GitHub; those are the owner's.";
const MERGE_PATH = /^\/?repos\/([\w.-]+)\/([\w.-]+)\/pulls\/(\d+)\/merge$/;
const MERGE_FIELD = /^(merge_method=(merge|squash|rebase)|commit_title=.*|sha=[0-9a-fA-F]{40})$/s;
const SUBSTITUTION = /\$\(|`|\$'|\$\{/;

// A GitHub API path as GitHub reads it: scheme, host and port, query and
// fragment dropped; %XX decoded; //, /./ and .. collapsed; no trailing slash;
// lower case.
export function apiPath(s) {
  let p = s;
  for (let k = 0; k < 3; k++) {
    const d = p.replace(/%([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
    if (d === p) break;
    p = d;
  }
  p = p.replace(/^[a-z][\w+.-]*:\/\/[^/]*/i, '').replace(/^api\.github\.com(:\d+)?/i, '');
  p = p.split(/[?#]/)[0];
  return posix.normalize(p || '.').replace(/\/+$/, '').toLowerCase();
}

// Merge endpoints, and the endpoints whose writes change main or the rules on it.
const MERGE_ENDPOINT = /(^|\/)(pulls\/[^/]+\/merge(-async)?|repos\/[^/]+\/[^/]+\/merges)$/;
// main or master, or a gh placeholder such as {branch} that may stand for it.
const MAIN = String.raw`(main|master|\{[^/]*\})`;
const REFS_COLLECTION = /(^|\/)git\/refs$/;
const MAIN_REF = new RegExp(String.raw`(^|\/)heads\/${MAIN}$`);
const PROTECTED_ENDPOINTS = [
  new RegExp(String.raw`(^|\/)git\/refs\/(heads\/)?${MAIN}$`),
  new RegExp(String.raw`(^|\/)branches\/${MAIN}\/rename$`),
  /(^|\/)branches\/[^/]+\/protection(\/|$)/,
  /(^|\/)(repos\/[^/]+\/[^/]+|orgs\/[^/]+|enterprises\/[^/]+)\/rulesets(\/|$)/,
  /(^|\/)repos\/[^/]+\/[^/]+\/(contents(\/|$)|merge-upstream$)/,
];
const isProtected = (path) => PROTECTED_ENDPOINTS.some((re) => re.test(path));
const GRAPHQL_MERGE = /mergePullRequest|enablePullRequestAutoMerge|mergeBranch/;
const GRAPHQL_RULES = /(BranchProtectionRule|RepositoryRuleset|\bcreateCommitOnBranch|\bupdateRefs?|\bdeleteRef)\b/;
// Text in a GraphQL call that the shell would rewrite, so the query can't be read:
// a backslash, or any SUBSTITUTION.
const UNREADABLE = new RegExp(String.raw`\\|` + SUBSTITUTION.source);

// The parts of a `gh api` call (args[0] is 'api'). method is what gh sends:
// -X/--method, else POST when it sends fields or a body, else GET. A short
// flag joined to its value (-XPUT, -X=PUT, -fkey=v, -if key=v) reads like a
// separate one.
const API_LONG = { '--method': 'X', '--raw-field': 'f', '--field': 'F', '--input': 'input', '--jq': 'q', '--header': 'H', '--template': 't', '--preview': 'p', '--hostname': 'hostname', '--cache': 'cache' };
function parseApi(args) {
  const r = { explicit: null, paths: [], fields: [], input: false, other: [] };
  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    let flag;
    let value;
    let m;
    if ((m = /^(--[a-z-]+)(?:=(.*))?$/s.exec(a)) && API_LONG[m[1]]) { flag = API_LONG[m[1]]; value = m[2]; }
    else if ((m = /^-i*([XfFqHtp])(.*)$/s.exec(a))) { flag = m[1]; value = m[2] === '' ? undefined : m[2].replace(/^=/, ''); }
    else if (a.startsWith('-')) { r.other.push(a); continue; }
    else { r.paths.push(a); continue; }
    if (value === undefined) value = args[++i];
    if (flag === 'X') r.explicit = value ?? '';
    else if (flag === 'f' || flag === 'F') r.fields.push({ raw: flag === 'f', value: value ?? '' });
    else if (flag === 'input') r.input = true;
    else if (flag !== 'q' || value === undefined) r.other.push(a);
  }
  r.method = (r.explicit ?? (r.fields.length || r.input ? 'POST' : 'GET')).toUpperCase();
  return r;
}

// True when a gh call writes: a PR merge, an alias, or an API call that isn't a GET.
function ghWrites(args) {
  const pos = args.filter((a) => !a.startsWith('-'));
  const pr = pos.indexOf('pr');
  if (pr !== -1 && pos.indexOf('merge', pr + 1) !== -1) return true;
  if (pos.includes('alias')) return true;
  const at = args.indexOf('api');
  return at !== -1 && parseApi(args.slice(at)).method !== 'GET';
}

// What a plain merge names, as { owner, repo, number, sha }, or null for any other call.
function parsePlainMerge(api) {
  const path = api.paths.length === 1 ? MERGE_PATH.exec(api.paths[0]) : null;
  const shas = api.fields.filter((f) => f.value.startsWith('sha='));
  const plain = path && shas.length === 1 && api.explicit !== null && api.method === 'PUT'
    && !api.input && !api.other.length
    && api.fields.every((f) => f.raw && MERGE_FIELD.test(f.value));
  if (!plain) return null;
  const [, owner, repo, number] = path;
  return { owner, repo, number, sha: shas[0].value.slice('sha='.length) };
}

// ctx.standalone: the gh call is the first word of its command (no env prefix
// or wrapper), is not piped and is not inside another shell.
// ctx.line: the whole command line, checked for command substitution.
function ghCheck(args, ctx = {}) {
  const pos = args.filter((a) => !a.startsWith('-'));
  const pr = pos.indexOf('pr');
  if (pr !== -1 && pos.indexOf('merge', pr + 1) !== -1) return `gh pr merge is not the allowed merge. ${PLAIN_MERGE_HINT}`;
  if (pos[0] === 'auth' && (pos[1] === 'token' || args.includes('--show-token') || args.includes('-t'))) return 'it prints the GitHub token.';
  const alias = pos.indexOf('alias');
  if (alias !== -1 && ['set', 'import'].includes(pos[alias + 1])) return 'it sets a gh alias, which could hide a merge or a write to main.';
  const at = args.indexOf('api');
  if (at === -1) return null;
  const api = parseApi(args.slice(at));
  const line = ctx.line ?? '';
  const merge = at === 0 && ctx.standalone && !SUBSTITUTION.test(line) ? parsePlainMerge(api) : null;
  if (merge) {
    const why = mergeCheck(merge);
    return why && `this merge is not allowed now: ${why}`;
  }
  const paths = api.paths.map(apiPath);
  if (paths.some((p) => MERGE_ENDPOINT.test(p))) return `it calls a GitHub merge endpoint in a way that is not the plain merge. ${PLAIN_MERGE_HINT}`;
  if (args.some((a) => GRAPHQL_MERGE.test(a))) return `it is a GraphQL merge. ${PLAIN_MERGE_HINT}`;
  if (args.some((a) => GRAPHQL_RULES.test(a) && /mutation/i.test(a))) return RULES_WHY;
  if (paths.includes('graphql')) {
    // The whole line, as unquoted braces split a query across segments.
    if (GRAPHQL_MERGE.test(line) || (GRAPHQL_RULES.test(line) && /mutation/i.test(line))) return RULES_WHY;
    if (api.input || api.fields.some((f) => f.value.replace(/^[^=]*=/, '').startsWith('@'))) {
      return 'it sends a GraphQL query from a file, which the guard cannot read.';
    }
    if (UNREADABLE.test(line)) return 'its GraphQL query holds escapes or substitution ($\', \\, $(, `, ${), so the guard cannot read it.';
  }
  if (api.method !== 'GET') {
    const values = api.fields.map((f) => apiPath(f.value.replace(/^[^=]*=/, '')));
    const refsWrite = paths.some((p) => REFS_COLLECTION.test(p)) && values.some((v) => MAIN_REF.test(v));
    if (refsWrite || paths.some(isProtected)) return RULES_WHY;
  }
  return null;
}

// A gh write that is not the first word of its command, as in Start-Process
// gh, xargs -n1 gh or find -exec gh: its arguments may be one quoted string
// or a comma list, so they are split on spaces and commas before reading.
function wrappedGhWrite(name, seg) {
  if (name === 'gh') return null;
  const k = seg.findIndex((t, j) => j > 0 && commandName(t) === 'gh');
  if (k === -1) return null;
  const words = seg.slice(k + 1).flatMap((t) => t.split(/[\s,]+/)).filter(Boolean);
  return ghWrites(words) ? `it runs a gh write through ${name}; a gh write must be the first word of its own command. ${PLAIN_MERGE_HINT}` : null;
}

// A web call outside gh (curl, Invoke-RestMethod, Invoke-WebRequest) that
// writes: -X/--request, any abbreviation of PowerShell's -Method or
// -CustomMethod (also -Method:Delete), or a body with no method given. A
// method the guard can't read, such as $m, counts as a write.
function lineWrites(line) {
  const re = /(?:^|[\s'"])(?:-X\s*|--request\s*|-([A-Za-z]+)(?:\s+|:))['"]?([^\s'"]*)/g;
  let m;
  let methodGiven = false;
  while ((m = re.exec(line))) {
    const name = m[1]?.toLowerCase();
    if (name !== undefined && !(name.length >= 2 && ('method'.startsWith(name) || 'custommethod'.startsWith(name)))) continue;
    methodGiven = true;
    if (!/^(GET|HEAD|OPTIONS)$/i.test(m[2])) return true;
  }
  if (methodGiven) return false;
  return /(?:^|\s)(?:-d|--data(?:-[a-z]+)?|--json|-F|--form|-T|--upload-file)(?=[\s=]|$)/.test(line) || /(?:^|\s)-(body|infile)\b/i.test(line);
}

// ---------- shells inside the command ----------

function innerCommand(name, args) {
  if (['bash', 'sh', 'zsh', 'dash'].includes(name)) {
    const i = args.findIndex((a) => /^-[a-z]*c[a-z]*$/.test(a));
    return i === -1 ? null : args[i + 1] ?? null;
  }
  if (name === 'powershell' || name === 'pwsh') {
    const i = args.findIndex((a) => /^-(c|co|com|comm|comma|comman|command)$/i.test(a));
    if (i !== -1) return args.slice(i + 1).join(' ');
    const e = args.findIndex((a) => /^-(e|ec|en|enc|encodedcommand)$/i.test(a));
    if (e !== -1 && args[e + 1]) return Buffer.from(args[e + 1], 'base64').toString('utf16le');
    return null;
  }
  if (name === 'cmd') {
    const i = args.findIndex((a) => /^\/[ck]$/i.test(a));
    return i === -1 ? null : args.slice(i + 1).join(' ');
  }
  if (name === 'iex' || name === 'invoke-expression') return args.join(' ');
  return null;
}

// ---------- entry ----------

const realGit = {
  currentBranch(dir) {
    try {
      return execFileSync('git', ['-C', dir, 'symbolic-ref', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch { return null; }
  },
  // Number of branches on the remote, or null when it can't be read.
  remoteBranches(dir, remote) {
    try {
      const out = execFileSync('git', ['-C', dir, 'ls-remote', '--heads', remote], { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] });
      return out.split('\n').filter((l) => l.trim()).length;
    } catch { return null; }
  },
};

const STDIN_SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'powershell', 'pwsh', 'cmd', 'iex', 'invoke-expression', 'source', '.', 'eval']);
const CD = new Set(['cd', 'chdir', 'set-location', 'sl', 'pushd']);

// The folder a cd moves to, so later commands in the line are judged there.
function cdTarget(args, cwd) {
  if (args.includes('-')) return cwd; // cd - : the folder isn't known here
  const named = args.findIndex((a) => /^-(path|literalpath)$/i.test(a));
  const t = named !== -1 ? args[named + 1] : args.find((a) => !a.startsWith('-') && !/^\/d$/i.test(a));
  if (t === undefined) return named !== -1 ? cwd : homedir();
  let d = t.replace(/^~(?=$|[\\/])/, homedir());
  d = fromGitBash(d);
  return isAbsolute(d) ? d : resolve(cwd, d);
}

// Git Bash paths on Windows: /c/... is C:/...
function fromGitBash(d) {
  if (process.platform !== 'win32') return d;
  if (/^\/[a-z](\/|$)/i.test(d)) return `${d[1]}:/${d.slice(3)}`;
  return d;
}

// Returns why the command is blocked, or null when it may run.
export function check(line, cwd = process.cwd(), git = realGit, depth = 0, session = null) {
  if (depth > 3) return 'it nests shells too deeply to check.';
  const segs = segments(line);
  const whole = lineChecks(segs.text);
  if (whole) return whole;
  // A heredoc fed to a shell is run, so its body is checked as commands.
  if (segs.bodies.length && segs.some((s) => STDIN_SHELLS.has(commandName(stripPrefix(s)[0] ?? '')))) {
    for (const body of segs.bodies) { const r = check(body, cwd, git, depth + 1, session); if (r) return r; }
  }
  const base = git;
  let carried = base; // after a git switch, for the next command in an && chain
  let piped = false; // the previous command pipes into this one
  for (const raw of segs) {
    const fromPipe = piped;
    piped = raw.sep === '|';
    git = carried;
    carried = base;
    const seg = stripPrefix(raw);
    if (!seg.length) continue;
    const name = commandName(seg[0]);
    const args = seg.slice(1);
    if (CD.has(name)) { cwd = cdTarget(args, cwd); if (raw.sep === '&&') carried = git; continue; }
    const inner = innerCommand(name, args);
    if (inner) { const r = check(inner, cwd, git, depth + 1, session); if (r) return r; }
    else if (HOOKS_PATH.test(seg.join(' ')) && !(name === 'git' && configReadOnly(args))) return HOOKS_PATH_WHY;
    const gitArgs = name === 'git' ? dropRedirects(args, seg.quoted.slice(1)) : null;
    const r = secretCheck(args)
      ?? deleteCheck(name, args, cwd, session, raw.some((t) => commandName(t) === 'xargs'), raw.brace)
      ?? (gitArgs ? gitCheck(gitArgs, cwd, git) : null)
      ?? (name === 'gh' ? ghCheck(args, { standalone: depth === 0 && raw[0] === seg[0] && !fromPipe && !piped, line }) : null)
      ?? wrappedGhWrite(name, seg);
    if (r) return r;
    // Only && runs the next command once the switch has worked.
    if (raw.sep === '&&') carried = gitArgs ? afterSwitch(gitArgs, cwd, git) : git;
  }
  return null;
}

// After `git checkout <branch>` or `git switch <branch>` (-b and -c too), later
// commands in the same folder are judged on that branch. A switch whose branch
// can't be read (`-`, --detach) leaves the branch unknown, so no push passes.
function afterSwitch(args, cwd, git) {
  const { dir, sub, rest } = parseGit(args, cwd);
  if (sub !== 'checkout' && sub !== 'switch') return git;
  let branch;
  const ci = rest.findIndex((a) => NEW_BRANCH[sub].includes(a));
  if (ci !== -1) branch = rest[ci + 1];
  else if (!rest.some((a) => a === '-' || a === '--detach' || a === '-d')) branch = rest.find((a) => !a.startsWith('-'));
  const here = resolve(dir);
  return {
    ...git,
    currentBranch: (d) => (resolve(d) === here ? branch ?? null : git.currentBranch(d)),
  };
}

async function main() {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  let reason;
  try {
    const data = JSON.parse(input);
    const command = data?.tool_input?.command;
    if (typeof command !== 'string') process.exit(0);
    reason = check(command, data.cwd || process.cwd(), realGit, 0, data.session_id);
  } catch (err) {
    reason = `the guard could not read its input (${err.message}), so it blocks to be safe.`;
  }
  if (reason) {
    process.stderr.write(`Blocked by the guard: ${reason}\n`);
    process.exit(2);
  }
  process.exit(0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
