// The merge check: the guard asks it about every plain merge, and it answers
// with the reason the merge is blocked, or null when it may go ahead (#56).
// Every rule is checked on GitHub, just before the merge:
// - the pull request is open, and the sha in the command is its latest commit;
// - no check run or commit status of that commit is unfinished, and of the
//   newest result of each check, at least one passed and none failed or was
//   cancelled (skipped and neutral are fine, but are not a pass);
// - every check named in .claude/required-checks.json on the repo's main is
//   there. A repo without that file follows the other rules only.
// No answer from GitHub, or one that can't be read, blocks the merge.
// Every repo commits a copy next to the guard; the source is kept in Home.

import { execFileSync } from 'node:child_process';

const REQUIRED = '.claude/required-checks.json';
const PAGE = 100;

// Reads one GitHub API path and returns the parsed JSON. Throws when it can't;
// the error has notFound set when GitHub answered 404.
function realGitHub(path) {
  try {
    return JSON.parse(execFileSync('gh', ['api', '--method', 'GET', path], {
      encoding: 'utf8', timeout: 15000, maxBuffer: 64 * 1024 * 1024, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    }));
  } catch (err) {
    const why = String(err.stderr || err.message).trim();
    throw Object.assign(new Error(why), { notFound: /\(HTTP 404\)/.test(why) });
  }
}

const isName = (v) => typeof v === 'string' && v.trim() !== '';
function expect(ok, what) { if (!ok) throw new Error(what); }

// Returns read()'s result; an error in it becomes a reason naming what was read.
class Unreadable extends Error {}
function reading(what, read) {
  try { return read(); } catch (err) { throw new Unreadable(`${what} could not be read from GitHub (${err.message}).`); }
}

// Every item of a paged list. GitHub's own count must match what was read.
function readAll(github, path, key) {
  const items = [];
  for (let page = 1; ; page++) {
    const answer = github(`${path}${path.includes('?') ? '&' : '?'}per_page=${PAGE}&page=${page}`);
    expect(Number.isInteger(answer?.total_count) && Array.isArray(answer[key]), 'unexpected answer');
    items.push(...answer[key]);
    if (items.length >= answer.total_count || !answer[key].length) {
      expect(items.length === answer.total_count, `read ${items.length} of ${answer.total_count}`);
      return items;
    }
  }
}

// The check run that decides each check, an app and a name: an unfinished one if
// there is any, as runs of one check can overlap on a commit; else the highest id.
function decidingRuns(runs) {
  const deciding = new Map();
  const unfinished = (run) => run.status !== 'completed';
  for (const run of runs) {
    expect(Number.isInteger(run?.id) && isName(run.name) && isName(run.status), 'unexpected answer');
    const key = JSON.stringify([run.app?.id, run.name]);
    const held = deciding.get(key);
    const wins = !held || (unfinished(run) === unfinished(held) ? run.id > held.id : unfinished(run));
    if (wins) deciding.set(key, run);
  }
  return [...deciding.values()];
}

function runResult({ name, status, conclusion }) {
  if (status !== 'completed') return { name, result: 'running', said: status };
  if (conclusion === 'success') return { name, result: 'passed' };
  if (conclusion === 'skipped' || conclusion === 'neutral') return { name, result: 'fine' };
  return { name, result: 'failed', said: conclusion };
}

// GitHub's combined status already holds only the newest status of each context.
function statusResult(status) {
  expect(isName(status?.context) && isName(status.state), 'unexpected answer');
  const { context: name, state } = status;
  if (state === 'success') return { name, result: 'passed' };
  return { name, result: state === 'pending' ? 'running' : 'failed', said: state };
}

// The names in the repo's list, read from main so a pull request can't loosen
// its own rule. No file means no list: the pull request was already read, so a
// 404 here isn't missing access.
function requiredChecks(github, repo) {
  let file;
  try { file = github(`${repo}/contents/${REQUIRED}?ref=main`); } catch (err) {
    if (err.notFound) return [];
    throw err;
  }
  expect(file?.encoding === 'base64' && typeof file.content === 'string', 'unexpected answer');
  const names = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
  expect(Array.isArray(names) && names.every(isName), 'it must be a JSON array of check names');
  return names;
}

// Returns why pull request number must not be merged at sha, or null. github is
// realGitHub, or a stand-in for it in the tests.
export function mergeCheck({ owner, repo, number, sha }, github = realGitHub) {
  const base = `repos/${owner}/${repo}`;
  try {
    const pr = reading('the pull request', () => {
      const answer = github(`${base}/pulls/${number}`);
      expect(isName(answer?.state) && isName(answer.head?.sha), 'unexpected answer');
      return answer;
    });
    if (pr.state !== 'open') return `the pull request is not open (it is ${pr.state}).`;
    if (pr.head.sha.toLowerCase() !== sha.toLowerCase()) return `the sha is not the pull request's latest commit, which is ${pr.head.sha}.`;

    const commit = `${base}/commits/${pr.head.sha}`;
    // filter=all: decidingRuns needs every run, not only the latest.
    const runs = reading('the check runs', () => decidingRuns(readAll(github, `${commit}/check-runs?filter=all`, 'check_runs')).map(runResult));
    const statuses = reading('the commit statuses', () => readAll(github, `${commit}/status`, 'statuses').map(statusResult));
    const required = reading(`the list of required checks (${REQUIRED} on main)`, () => requiredChecks(github, base));

    const checks = [...runs, ...statuses];
    const failed = checks.find((c) => c.result === 'failed');
    if (failed) return `the check "${failed.name}" did not pass (${failed.said}).`;
    const running = checks.find((c) => c.result === 'running');
    if (running) return `the check "${running.name}" is still running (${running.said}).`;
    const missing = required.find((name) => !checks.some((c) => c.name === name));
    if (missing !== undefined) return `the check "${missing}" is missing on the latest commit; ${REQUIRED} on main lists it.`;
    if (!checks.some((c) => c.result === 'passed')) return 'no check on the latest commit has passed.';
    return null;
  } catch (err) {
    if (err instanceof Unreadable) return err.message;
    throw err;
  }
}
