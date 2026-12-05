// Saves this release's sample database of invented records (ticket 23) to
// src/release/samples/mhizha-<package.json version>.db. Run it just before
// tagging a release, then commit the file. Never replaces a saved sample.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const r = spawnSync('pnpm', ['vitest', 'run', 'src/release/samples.test.ts'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, MHIZHA_SAVE_SAMPLE: version },
});
process.exit(r.status ?? 1);
