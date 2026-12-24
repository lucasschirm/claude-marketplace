/**
 * Tests for check-epic.mjs, run by `node --test` (CI runs this file directly).
 *
 * Each test writes its own drafts folder under the OS temporary directory, starting
 * from a coherent two-package epic, and changes one thing. The shipped templates are
 * read from this repository, and some file references point at real repository paths
 * (REAL_FILE), which the tests create in a temporary directory.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkEpic, loadDrafts, planDigest, renderBodies, verifyPublished } from './check-epic.mjs';

// A throwaway repository holding the one real file the plans reference.
const REPO_ROOT = mkdtempSync(join(tmpdir(), 'check-epic-repo-'));
mkdirSync(join(REPO_ROOT, 'scripts'), { recursive: true });
writeFileSync(join(REPO_ROOT, 'scripts/gh.sh'), '#!/usr/bin/env bash\nshow_help() {\n  echo help\n}\n');
const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'check-epic.mjs');
const REAL_FILE = 'scripts/gh.sh';
const temporaryDirs = [];

after(() => [REPO_ROOT, ...temporaryDirs].forEach((dir) => rmSync(dir, { recursive: true, force: true })));

const EPIC = {
  'Original request': '> Build the thing.',
  "What we're building": 'A thing.',
  "Why we're building it": 'People need it.',
  Requirements: '- **R1** — It stores things.\n- **R2** — It shows things.',
  'Shared context': 'Code read at commit abc1234.',
  Assumptions: 'None',
  Strategy: 'Contract-first parallel.',
  Contracts: '### C1 — Thing API\n\nProvider: P1\nConsumers: P2\n\n`GET /things`',
  Packages: 'Progress: **0/2 packages completed**\n\n- [ ] P1 — Store (after: none)\n- [ ] P2 — Screen (after: P1)',
  'External prerequisites': 'None',
  'Out of scope': 'None',
  'Open questions': 'None',
  'Review status': 'Not reviewed yet.',
  Branch: 'Feature branch: `feature/thing` (cut from `dev`)',
};

const pkg = (overrides) => ({
  'What this package delivers': 'Part of the thing.',
  Covers: 'R1',
  'Depends on': 'None',
  'Context brief': 'Follow the existing pattern.',
  Files: '### Owns\n\n- `backend/src/thing/` (new)\n\n### Read first\n\n- `scripts/gh.sh` — `show_help`: the pattern',
  Contracts: 'Provides C1',
  'Acceptance criteria': '- [ ] It works',
  'Test cases': '- [ ] (unit) it works',
  Rules: 'Branch from the feature branch.',
  ...overrides,
});

const P2 = {
  Covers: 'R2',
  'Depends on': 'P1',
  Files: '### Owns\n\n- `frontend/src/thing/` (new)\n\n### Read first\n\n- `backend/src/thing/api.ts` (from P1)',
  Contracts: 'Uses C1',
};

const toMarkdown = (sections) =>
  Object.entries(sections)
    .map(([title, body]) => `## ${title}\n\n${body}\n`)
    .join('\n');

function drafts({ epic = {}, p1 = {}, p2 = {}, extra = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'check-epic-'));
  temporaryDirs.push(dir);
  writeFileSync(join(dir, 'epic.md'), `# [EPIC] Thing\n\n${toMarkdown({ ...EPIC, ...epic })}`);
  writeFileSync(join(dir, 'P1.md'), `# [TASK] Store\n\n${toMarkdown(pkg(p1))}`);
  if (p2) writeFileSync(join(dir, 'P2.md'), `# [TASK] Screen\n\n${toMarkdown(pkg({ ...P2, ...p2 }))}`);
  for (const [name, sections] of Object.entries(extra)) {
    writeFileSync(join(dir, name), `# [TASK] Extra\n\n${toMarkdown(pkg(sections))}`);
  }
  return dir;
}

const errorsOf = (options) => checkEpic(loadDrafts(drafts(options)), REPO_ROOT);
const assertError = (options, pattern) => {
  const errors = errorsOf(options);
  assert.ok(errors.some((e) => pattern.test(e)), `expected ${pattern}, got:\n${errors.join('\n')}`);
};

test('a coherent plan has no errors', () => assert.deepEqual(errorsOf(), []));

test('a one-package plan has no errors', () => {
  assert.deepEqual(
    errorsOf({
      epic: { Contracts: 'None', Packages: '- [ ] P1 — All (after: none)' },
      p1: { Covers: 'R1, R2', Contracts: 'None' },
      p2: null,
    }),
    [],
  );
});

test('missing and empty sections are reported', () => {
  assertError({ epic: { Strategy: '' } }, /epic\.md.*"Strategy" is empty/);
  assertError({ epic: { Strategy: '<!-- hint only -->' } }, /"Strategy" is empty/);
  assertError({ p1: { 'Test cases': '' } }, /P1\.md.*"Test cases" is empty/);
  const dir = drafts();
  writeFileSync(join(dir, 'P1.md'), readFileSync(join(dir, 'P1.md'), 'utf8').replace('## Rules', '## Other'));
  assert.ok(checkEpic(loadDrafts(dir), REPO_ROOT).some((e) => /P1\.md.*"Rules" is missing/.test(e)));
});

test('a repeated section heading is reported', () =>
  assertError({ p1: { Rules: 'Branch first.\n\n## Covers\n\nR1' } }, /P1\.md.*"Covers" appears more than once/));

test('unfilled template placeholders are reported', () =>
  assertError({ p1: { 'Context brief': 'Use {{pattern}}' } }, /P1\.md.*\{\{pattern\}\}/));

test('headings inside code fences are not sections', () => {
  assert.deepEqual(errorsOf({ epic: { 'Shared context': 'See\n\n```md\n## Not a section\n```' } }), []);
});

test('every requirement is covered by exactly one package', () => {
  assertError({ p2: { Covers: 'R1' } }, /R2 is not covered/);
  assertError({ p2: { Covers: 'R1, R2' } }, /R1 is covered by P1, P2/);
  assertError({ p2: { Covers: 'R2, R9' } }, /R9.*not a requirement/);
});

test('the epic list and the package files agree', () => {
  assertError({ epic: { Packages: '- [ ] P1 — Store (after: none)' } }, /P2.*not listed/);
  assertError({ p2: null }, /P2.*no draft file/);
  assertError({ p2: { 'Depends on': 'None' } }, /P2.*epic says after P1.*package says None/);
});

test('dependency cycles are reported', () =>
  assertError(
    {
      epic: { Packages: '- [ ] P1 — Store (after: P2)\n- [ ] P2 — Screen (after: P1)' },
      p1: { 'Depends on': 'P2' },
    },
    /cycle/i,
  ));

test('parallel packages may not own the same path, ordered ones may', () => {
  const nested = '### Owns\n\n- `backend/src/thing/screen.ts` (new)\n\n### Read first\n\n- `scripts/gh.sh`';
  assert.deepEqual(errorsOf({ p2: { Files: nested } }), []);
  assertError(
    {
      epic: { Packages: '- [ ] P1 — Store (after: none)\n- [ ] P2 — Screen (after: none)' },
      p2: { 'Depends on': 'None', Files: nested },
    },
    /P1 and P2.*backend\/src\/thing\//,
  );
});

test('ordering is transitive for ownership', () => {
  assert.deepEqual(
    errorsOf({
      epic: {
        Requirements: `${EPIC.Requirements}\n- **R3** — It exports.`,
        Packages: `${EPIC.Packages}\n- [ ] P3 — Export (after: P2)`,
      },
      extra: { 'P3.md': { Covers: 'R3', 'Depends on': 'P2', Contracts: 'None' } },
    }),
    [],
  );
});

test('referenced files and symbols must exist', () => {
  const files = (owns, read) => ({ Files: `### Owns\n\n${owns}\n\n### Read first\n\n${read}` });
  assertError({ p1: files('- `backend/nope.ts`', `- \`${REAL_FILE}\``) }, /backend\/nope\.ts.*does not exist/);
  assertError({ p1: files('- `a/` (new)', '- `backend/nope.ts`') }, /backend\/nope\.ts.*does not exist/);
  assertError({ p1: files('- `a/` (new)', `- \`${REAL_FILE}\` — \`noSuchSymbol\``) }, /noSuchSymbol.*not found/);
  assertError({ p1: files('- `a/` (new)', `- \`${REAL_FILE}:12\``) }, /line number/);
  assertError({ p1: files('- `backend/**/*.ts`', `- \`${REAL_FILE}\``) }, /wildcard/);
  assertError({ p1: files('- `../outside.ts` (new)', `- \`${REAL_FILE}\``) }, /inside the repository/);
  assertError({ p1: files('none', `- \`${REAL_FILE}\``) }, /owns no files/);
});

test('a file produced by another package needs that dependency', () =>
  assertError(
    { p1: { Files: '### Owns\n\n- `a/` (new)\n\n### Read first\n\n- `b.ts` (from P2)' } },
    /P1.*from P2.*does not depend on P2/,
  ));

test('contracts name real packages and both sides mention them', () => {
  assertError({ epic: { Contracts: '### C1 — X\n\nProvider: P7\nConsumers: P2' } }, /C1.*P7/);
  assertError({ epic: { Contracts: '### C1 — X\n\nConsumers: P2' } }, /C1.*no Provider/);
  assertError({ p2: { Contracts: 'None' } }, /P2.*does not mention C1/);
  assertError({ p2: { Contracts: 'Uses C1 and C4' } }, /C4.*not defined/);
});

test('open questions block the plan', () =>
  assertError({ epic: { 'Open questions': '- Which roles?' } }, /open questions/i));

test('the digest follows the guarded sections only', () => {
  const digest = (options) => planDigest(loadDrafts(drafts(options)));
  const base = digest();
  assert.equal(digest({ epic: { 'Review status': 'Approved' } }), base);
  assert.equal(digest({ p1: { 'Context brief': 'Reworded.' } }), base);
  assert.notEqual(digest({ epic: { Contracts: `${EPIC.Contracts}\n\nchanged` } }), base);
  assert.notEqual(digest({ epic: { 'Shared context': 'Another decision.' } }), base);
  assert.notEqual(digest({ epic: { Assumptions: '- Admins only (P1 confirms)' } }), base);
  assert.notEqual(digest({ p1: { 'Acceptance criteria': '- [ ] It works twice' } }), base);
});

test('render replaces package ids and verify detects drift', () => {
  const dir = drafts();
  const numbers = { epic: 100, P1: 101, P2: 102 };
  const bodies = renderBodies(loadDrafts(dir), numbers);
  assert.match(bodies.epic, /^- \[ \] #101 — Store \(after: none\)$/m);
  assert.match(bodies.epic, /^- \[ \] #102 — Screen \(after: #101\)$/m);
  assert.doesNotMatch(bodies.epic, /^# \[EPIC\]/m);
  assert.match(bodies.P2, /part of #100/i);
  assert.throws(() => renderBodies(loadDrafts(dir), { epic: 100, P1: 101 }), /P2/);

  const published = mkdtempSync(join(tmpdir(), 'check-epic-pub-'));
  temporaryDirs.push(published);
  for (const [id, body] of Object.entries(bodies)) {
    writeFileSync(join(published, `${id}.md`), body.replaceAll('\n', '\r\n').trimEnd());
  }
  assert.deepEqual(verifyPublished(bodies, published), []);
  writeFileSync(join(published, 'P2.md'), 'old text');
  assert.match(verifyPublished(bodies, published)[0], /P2/);
});

test('ten or more packages do not collide when rendered', () => {
  const dir = drafts({ p1: { 'Context brief': 'See P10 and P1.' }, extra: { 'P10.md': {} } });
  const bodies = renderBodies(loadDrafts(dir), { epic: 1, P1: 2, P2: 3, P10: 4 });
  assert.match(bodies.P1, /See #4 and #2\./);
});

test('the shipped templates define every section the checker reads', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-epic-tpl-'));
  temporaryDirs.push(dir);
  mkdirSync(dir, { recursive: true });
  const strip = (f) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../templates', f), 'utf8').replace(/^---[\s\S]*?---\n/, '');
  writeFileSync(join(dir, 'epic.md'), strip('epic.md'));
  writeFileSync(join(dir, 'P1.md'), strip('development_task.md'));
  const errors = checkEpic(loadDrafts(dir), REPO_ROOT);
  assert.ok(errors.length > 0, 'a blank template must not pass');
  assert.deepEqual(errors.filter((e) => /is missing/.test(e)), []);
});

test('the command line exits 0 on success and 1 on errors', () => {
  const output = execFileSync('node', [SCRIPT, 'check', drafts()], { cwd: REPO_ROOT, encoding: 'utf8' });
  assert.match(output, /PASS/);
  assert.match(output, /digest: [0-9a-f]{12}/);
  assert.throws(() => execFileSync('node', [SCRIPT, 'check', drafts({ p2: { Covers: 'R1' } })], { cwd: REPO_ROOT, stdio: 'pipe' }));
});

test('the command line resolves the repository from the git top level, not a subdirectory', () => {
  const repo = mkdtempSync(join(tmpdir(), 'check-epic-git-'));
  temporaryDirs.push(repo);
  execFileSync('git', ['init', '-q', repo]);
  mkdirSync(join(repo, 'scripts'), { recursive: true });
  mkdirSync(join(repo, 'sub'), { recursive: true });
  writeFileSync(join(repo, 'scripts/gh.sh'), '#!/usr/bin/env bash\nshow_help() {\n  echo help\n}\n');
  const output = execFileSync('node', [SCRIPT, 'check', drafts()], { cwd: join(repo, 'sub'), encoding: 'utf8' });
  assert.match(output, /digest/);
});
