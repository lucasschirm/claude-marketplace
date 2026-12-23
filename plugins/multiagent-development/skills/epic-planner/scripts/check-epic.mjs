#!/usr/bin/env node
/**
 * Mechanical gate for epic plans written by the `epic-planner` skill.
 *
 * The drafts are `epic.md` and `P<n>.md` files in a folder outside the repository.
 * `check` reports structural problems: template sections, requirement coverage by
 * exactly one package, order agreement between the epic list and each package,
 * dependency cycles, ownership overlap between packages that can run in parallel,
 * existence of referenced files and symbols, contract parties and open questions.
 * It exists so that the independent `epic-plan-reviewer` agent spends its effort on
 * judgment. Passing it is necessary, not sufficient.
 *
 * `render` swaps package ids for issue numbers. `verify` compares the text saved
 * from GitHub with the approved drafts; it catches a GitHub body that drifted from
 * the approved text (this has happened in practice).
 *
 * Paths and symbols are resolved against the git top level of the current working
 * directory (the working directory itself outside git), not the drafts folder.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The repository being planned for is the git top level of the working directory
// (falling back to the working directory itself). Templates come from the
// repository's .github/ISSUE_TEMPLATE when present, else from ../templates here.
function findRepoRoot() {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return process.cwd();
  }
}
const REPO_ROOT = findRepoRoot();
const BUNDLED_TEMPLATES = resolve(dirname(fileURLToPath(import.meta.url)), '../templates');
const TEMPLATE_DIR = '.github/ISSUE_TEMPLATE';
const EPIC_TEMPLATE = 'epic.md';
const PACKAGE_TEMPLATE = 'development_task.md';
const NONE = 'None';

// The sections that carry the plan's substance. planDigest hashes only these, so a
// review approval survives rewording elsewhere (Test cases, Rules, Context brief and
// Review status are not guarded) and is voided by any change to these.
const GUARDED_EPIC_SECTIONS = [
  'Original request',
  'Requirements',
  'Shared context',
  'Assumptions',
  'Strategy',
  'Contracts',
  'Packages',
  'External prerequisites',
  'Out of scope',
];
const GUARDED_PACKAGE_SECTIONS = ['Covers', 'Depends on', 'Files', 'Contracts', 'Acceptance criteria'];

// Orders ids by their number, so P2 sorts before P10. Compares only the digits.
const byNumber = (a, b) => Number(a.slice(1)) - Number(b.slice(1));
// Unique ids such as R1 or P2 found in text, in numeric order. Whole words only, so
// R1 does not match inside R10.
const idsIn = (text, prefix) => [...new Set(text.match(new RegExp(`\\b${prefix}\\d+\\b`, 'g')) ?? [])].sort(byNumber);
// Removes HTML comments. Template hints are comments, so a section holding only a
// hint counts as empty.
const withoutComments = (text) => text.replace(/<!--[\s\S]*?-->/g, '').trim();
// Joins ids for a message, using the word None when the list is empty.
const listOrNone = (ids) => (ids.length ? ids.join(', ') : NONE);

/**
 * Splits markdown into sections keyed by heading text.
 *
 * Only headings with exactly `level` hash marks start a section; text before the
 * first such heading is dropped. Lines inside fenced code blocks are never headings,
 * so a fenced `## example` stays part of its section. A repeated heading starts its
 * body again and is added to `repeated`, so the caller can report the lost text.
 * Each body has its HTML comments removed and is trimmed.
 *
 * @param {string} markdown Text to split.
 * @param {number} [level=2] Heading depth: 2 for template sections, 3 for sub-sections
 *   such as "Owns" under Files, or "C1 — name" under Contracts.
 * @param {string[]} [repeated] Receives each heading that appears more than once.
 * @returns {Map<string, string>} Heading text to section body, in document order.
 */
function parseSections(markdown, level = 2, repeated = []) {
  const sections = new Map();
  const marker = `${'#'.repeat(level)} `;
  let title = null;
  let fence = null;
  for (const line of markdown.split('\n')) {
    const fenceMark = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (fenceMark && !fence) fence = fenceMark;
    else if (fenceMark && fenceMark[0] === fence[0] && fenceMark.length >= fence.length) fence = null;
    else if (!fence && line.startsWith(marker)) {
      title = line.slice(marker.length).trim();
      if (sections.has(title)) repeated.push(title);
      sections.set(title, '');
      continue;
    }
    if (title !== null) sections.set(title, `${sections.get(title)}${line}\n`);
  }
  for (const [key, body] of sections) sections.set(key, withoutComments(body));
  return sections;
}

// Reads one draft. The title is the first line, "# <issue title>"; the rest is the body
// that becomes the GitHub issue text. Sections are read at level 2.
function parseDraft(id, file, markdown) {
  const text = markdown.replaceAll('\r\n', '\n');
  const title = text.match(/^# (.+)\n/)?.[1].trim() ?? '';
  const repeated = [];
  return { id, file, title, body: text.replace(/^# .+\n+/, ''), sections: parseSections(text, 2, repeated), repeated };
}

/**
 * Reads the drafts from a folder.
 *
 * Package drafts are every file named `P<n>.md`, sorted P1, P2, … P10. Each draft is
 * `{ id, file, title, body, sections }`, where `title` comes from the first line and
 * `sections` comes from `parseSections`. Nothing is validated here.
 *
 * @param {string} dir Folder holding `epic.md` and the package drafts.
 * @returns {{epic: object, packages: object[]}} The epic draft and the sorted package drafts.
 * @throws {Error} The file-system error if `dir` or `epic.md` cannot be read.
 */
export function loadDrafts(dir) {
  const read = (file) => readFileSync(join(dir, file), 'utf8');
  const packages = readdirSync(dir)
    .filter((file) => /^P\d+\.md$/.test(file))
    .map((file) => file.slice(0, -3))
    .sort(byNumber)
    .map((id) => parseDraft(id, `${id}.md`, read(`${id}.md`)));
  return { epic: parseDraft('epic', 'epic.md', read('epic.md')), packages };
}

// Body of a named section, or an empty string when the draft has no such heading.
const section = (draft, title) => draft.sections.get(title) ?? '';

// Checks one draft against its template in .github/ISSUE_TEMPLATE. Reports a missing
// title line, a template section that is missing or empty, and an unfilled {{placeholder}}.
// Throws if the template cannot be read.
function templatePath(repoRoot, template) {
  const own = join(repoRoot, TEMPLATE_DIR, template);
  return existsSync(own) ? own : join(BUNDLED_TEMPLATES, template);
}

function checkShape(draft, template, repoRoot) {
  const errors = [];
  if (!draft.title) errors.push(`${draft.file}: first line must be "# <issue title>"`);
  for (const heading of draft.repeated) errors.push(`${draft.file}: section "${heading}" appears more than once`);
  const expected = parseSections(readFileSync(templatePath(repoRoot, template), 'utf8'));
  for (const title of expected.keys()) {
    if (!draft.sections.has(title)) errors.push(`${draft.file}: section "${title}" is missing`);
    else if (!section(draft, title)) errors.push(`${draft.file}: section "${title}" is empty (write "${NONE}" if it does not apply)`);
  }
  for (const placeholder of new Set(withoutComments(draft.body).match(/\{\{[^{}\n]+\}\}/g) ?? [])) {
    errors.push(`${draft.file}: placeholder ${placeholder} was not filled in`);
  }
  return errors;
}

// Each requirement ("- **R<n>**" in the epic) must appear in exactly one package's
// Covers section. Reports uncovered requirements, shared ones, and unknown ids.
function checkCoverage(epic, packages) {
  const errors = [];
  const requirements = [...section(epic, 'Requirements').matchAll(/^- \*\*(R\d+)\*\*/gm)].map((m) => m[1]);
  if (!requirements.length) errors.push('epic.md: no requirements found (format: "- **R1** — text")');
  const owners = new Map(requirements.map((id) => [id, []]));
  for (const pkg of packages) {
    for (const id of idsIn(section(pkg, 'Covers'), 'R')) {
      if (owners.has(id)) owners.get(id).push(pkg.id);
      else errors.push(`${pkg.file}: covers ${id}, which is not a requirement of the epic`);
    }
  }
  for (const [id, ids] of owners) {
    if (!ids.length) errors.push(`${id} is not covered by any package`);
    if (ids.length > 1) errors.push(`${id} is covered by ${ids.join(', ')}; make one package accountable`);
  }
  return errors;
}

// The package ids a package names in its Depends on section (direct dependencies only).
const dependenciesOf = (pkg) => idsIn(section(pkg, 'Depends on'), 'P');

// The epic's Packages list must name every package draft, once, with an "(after: …)"
// clause, and that clause must equal the package's own Depends on set. Each dependency
// must be a draft that exists.
function checkOrder(epic, packages) {
  const errors = [];
  const listed = new Map();
  for (const [, id, after] of section(epic, 'Packages').matchAll(/^- \[[ x]\] (P\d+) — .*\(after: ([^)]*)\)\s*$/gm)) {
    listed.set(id, idsIn(after, 'P'));
  }
  const drafted = new Set(packages.map((pkg) => pkg.id));
  for (const id of listed.keys()) if (!drafted.has(id)) errors.push(`${id} is listed in the epic but has no draft file`);
  for (const pkg of packages) {
    if (!listed.has(pkg.id)) {
      errors.push(`${pkg.id} is not listed in the epic (format: "- [ ] ${pkg.id} — title (after: none)")`);
      continue;
    }
    const inEpic = listOrNone(listed.get(pkg.id));
    const inPackage = listOrNone(dependenciesOf(pkg));
    if (inEpic !== inPackage) errors.push(`${pkg.id}: epic says after ${inEpic}, package says ${inPackage}`);
    for (const id of dependenciesOf(pkg)) if (!drafted.has(id)) errors.push(`${pkg.file}: depends on ${id}, which does not exist`);
  }
  return errors;
}

/**
 * Computes, for each package, every package it depends on directly or through others.
 *
 * Used for two checks: a package that is its own ancestor is in a dependency cycle,
 * and two packages where one is an ancestor of the other are ordered, so they are not
 * reported as overlapping.
 *
 * @param {object[]} packages Package drafts.
 * @returns {Map<string, Set<string>>} Package id to its transitive dependency ids.
 */
function ancestorsByPackage(packages) {
  const direct = new Map(packages.map((pkg) => [pkg.id, dependenciesOf(pkg)]));
  const ancestors = new Map();
  for (const id of direct.keys()) {
    const seen = new Set();
    const queue = [...direct.get(id)];
    while (queue.length) {
      const next = queue.pop();
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(...(direct.get(next) ?? []));
    }
    ancestors.set(id, seen);
  }
  return ancestors;
}

// The "- `path`" lines under one sub-heading of Files ("Owns" or "Read first"). Each
// entry records whether it is marked (new), the "(from P<n>)" source, and any symbol
// named after a dash.
function fileEntries(pkg, heading) {
  const body = parseSections(section(pkg, 'Files'), 3).get(heading) ?? '';
  return [...body.matchAll(/^- `([^`]+)`(.*)$/gm)].map(([, path, rest]) => ({
    path,
    isNew: /^\s*\(new\)/.test(rest),
    from: rest.match(/^\s*\(from (P\d+)\)/)?.[1] ?? null,
    symbol: rest.match(/^\s*(?:\([^)]*\)\s*)?— `([^`]+)`/)?.[1] ?? null,
  }));
}

// Checks one file entry and returns a message, or null when it is acceptable. Line
// numbers and wildcards are rejected because they go stale. A (new) path is not looked
// up. A (from P<n>) path needs that package among this package's ancestors. Any other
// path must exist, and a named symbol must appear in its text (folders are not searched).
function checkPath(pkg, entry, ancestors, repoRoot) {
  const at = `${pkg.id}: \`${entry.path}\``;
  if (/:\d/.test(entry.path)) return `${at} has a line number; name a symbol instead, lines move`;
  if (/[*?]/.test(entry.path)) return `${at} has a wildcard; use a folder path ending in "/"`;
  if (isAbsolute(entry.path) || normalize(entry.path).startsWith('..')) return `${at} must be a path inside the repository`;
  if (entry.isNew) return null;
  if (entry.from) {
    return ancestors.has(entry.from) ? null : `${at} comes from ${entry.from}, but ${pkg.id} does not depend on ${entry.from}`;
  }
  const absolute = join(repoRoot, entry.path);
  if (!existsSync(absolute)) return `${at} does not exist; mark it "(new)" or "(from P<n>)" if a package creates it`;
  if (entry.symbol && !entry.path.endsWith('/') && !readFileSync(absolute, 'utf8').includes(entry.symbol)) {
    return `${at}: \`${entry.symbol}\` was not found in the file`;
  }
  return null;
}

// True when two paths are equal, or one is a folder (ends in "/") that contains the other.
const overlaps = (a, b) => a === b || (a.endsWith('/') && b.startsWith(a)) || (b.endsWith('/') && a.startsWith(b));

// Checks the Files section of every package. Reports a dependency cycle, a package with
// no Owns entries, and a path error from checkPath. Then reports ownership overlap for
// each pair of packages that neither depends on the other, directly or through others.
// Only Owns takes part in the overlap check; Read first may overlap freely.
function checkFiles(packages, repoRoot) {
  const errors = [];
  const ancestors = ancestorsByPackage(packages);
  const owned = new Map();
  for (const pkg of packages) {
    if (ancestors.get(pkg.id).has(pkg.id)) errors.push(`${pkg.id} is part of a dependency cycle`);
    owned.set(pkg.id, fileEntries(pkg, 'Owns'));
    if (!owned.get(pkg.id).length) errors.push(`${pkg.id} owns no files (format: "- \`path\`" under "### Owns")`);
    for (const entry of [...owned.get(pkg.id), ...fileEntries(pkg, 'Read first')]) {
      const error = checkPath(pkg, entry, ancestors.get(pkg.id), repoRoot);
      if (error) errors.push(error);
    }
  }
  packages.forEach((a, index) => {
    for (const b of packages.slice(index + 1)) {
      if (ancestors.get(a.id).has(b.id) || ancestors.get(b.id).has(a.id)) continue;
      const shared = owned.get(a.id).filter((x) => owned.get(b.id).some((y) => overlaps(x.path, y.path)));
      if (shared.length) {
        errors.push(`${a.id} and ${b.id} can run in parallel but both own ${shared.map((x) => `\`${x.path}\``).join(', ')}; merge them, order them, or give the path one owner`);
      }
    }
  });
  return errors;
}

// Checks the epic's contracts ("### C<n> — name" with Provider and Consumers lines).
// Each contract must name existing packages, and each named package's Contracts section
// must mention the contract. A package that cites a contract the epic does not define
// is also reported.
function checkContracts(epic, packages) {
  const errors = [];
  const byId = new Map(packages.map((pkg) => [pkg.id, pkg]));
  const defined = new Set();
  for (const [heading, body] of parseSections(section(epic, 'Contracts'), 3)) {
    const id = heading.match(/^C\d+\b/)?.[0];
    if (!id) continue;
    defined.add(id);
    for (const role of ['Provider', 'Consumers']) {
      const parties = idsIn(body.match(new RegExp(`^${role}: (.+)$`, 'm'))?.[1] ?? '', 'P');
      if (!parties.length) errors.push(`${id} has no ${role} line`);
      for (const party of parties) {
        if (!byId.has(party)) errors.push(`${id} names ${party}, which does not exist`);
        else if (!idsIn(section(byId.get(party), 'Contracts'), 'C').includes(id)) errors.push(`${party}: Contracts section does not mention ${id}`);
      }
    }
  }
  for (const pkg of packages) {
    for (const id of idsIn(section(pkg, 'Contracts'), 'C')) {
      if (!defined.has(id)) errors.push(`${pkg.file}: ${id} is not defined in the epic`);
    }
  }
  return errors;
}

/**
 * Runs every check on a set of drafts.
 *
 * Besides the checks described in the file header, reports a plan with no package
 * drafts, and an epic whose Open questions section is not exactly "None". The review
 * must not start while questions are open.
 *
 * @param {{epic: object, packages: object[]}} drafts Output of `loadDrafts`.
 * @param {string} [repoRoot=REPO_ROOT] Repository that supplies the templates and the
 *   files named in the drafts. Defaults to the repository containing this script.
 * @returns {string[]} One message per problem, in check order. Empty when the plan passes.
 * @throws {Error} If a template cannot be read, or a symbol is looked up in a path that
 *   exists but is a directory written without a trailing "/".
 */
export function checkEpic({ epic, packages }, repoRoot = REPO_ROOT) {
  const errors = [
    ...checkShape(epic, EPIC_TEMPLATE, repoRoot),
    ...packages.flatMap((pkg) => checkShape(pkg, PACKAGE_TEMPLATE, repoRoot)),
    ...checkCoverage(epic, packages),
    ...checkOrder(epic, packages),
    ...checkFiles(packages, repoRoot),
    ...checkContracts(epic, packages),
  ];
  if (!packages.length) errors.push('no package drafts found (P1.md, P2.md, ...)');
  const questions = section(epic, 'Open questions');
  if (questions && !/^none\.?$/i.test(questions)) errors.push('epic.md: open questions remain; ask the user before the review');
  return errors;
}

/**
 * Fingerprints the plan's substance, for tying a review approval to exact text.
 *
 * Hashes, in order, the id, section name and body of each section listed in
 * GUARDED_EPIC_SECTIONS, then GUARDED_PACKAGE_SECTIONS for each package. Bodies
 * have HTML comments removed, so a template hint is not part of the plan. Packages
 * are hashed in the order given, which `loadDrafts` makes P-number order.
 *
 * @param {{epic: object, packages: object[]}} drafts Output of `loadDrafts`.
 * @returns {string} The first 12 hex characters of a SHA-256 digest.
 */
export function planDigest({ epic, packages }) {
  const hash = createHash('sha256');
  const add = (draft, titles) => titles.forEach((title) => hash.update(`${draft.id}\0${title}\0${section(draft, title)}\0`));
  add(epic, GUARDED_EPIC_SECTIONS);
  packages.forEach((pkg) => add(pkg, GUARDED_PACKAGE_SECTIONS));
  return hash.digest('hex').slice(0, 12);
}

/**
 * Builds the GitHub body text for the epic and for every package.
 *
 * Every "P<n>" token in a body becomes "#<number>" when `numbers` has that id, and is
 * left as written otherwise. The replacement is textual: a "P1" inside a code span or a
 * link is rewritten too. A package body starts with "Part of #<epic>" and a blank line.
 * Titles are not part of the body; `github.md` passes them to the issue create call.
 *
 * @param {{epic: object, packages: object[]}} drafts Output of `loadDrafts`.
 * @param {Record<string, number>} numbers Issue numbers keyed by draft id ("epic", "P1", …),
 *   as read from numbers.json.
 * @returns {Record<string, string>} Body text keyed by draft id.
 * @throws {Error} If `numbers` has no integer for the epic or for any package draft.
 */
export function renderBodies({ epic, packages }, numbers) {
  for (const { id } of [epic, ...packages]) {
    if (!Number.isInteger(numbers[id])) throw new Error(`numbers.json has no issue number for ${id}`);
  }
  const link = (body) => body.replace(/\bP\d+\b/g, (id) => (Number.isInteger(numbers[id]) ? `#${numbers[id]}` : id));
  const bodies = { epic: link(epic.body) };
  for (const pkg of packages) bodies[pkg.id] = `Part of #${numbers.epic}\n\n${link(pkg.body)}`;
  return bodies;
}

// Normalises CRLF line endings and surrounding whitespace, so GitHub's copy of a body
// compares equal to the approved text.
const canonical = (text) => text.replaceAll('\r\n', '\n').trim();

/**
 * Compares the bodies GitHub holds with the approved text.
 *
 * Reads `<publishedDir>/<id>.md` for every id in `bodies`. Line endings and surrounding
 * whitespace are ignored; everything else must match exactly. A missing file is
 * reported, not thrown.
 *
 * @param {Record<string, string>} bodies Output of `renderBodies`, keyed by draft id.
 * @param {string} publishedDir Folder of text saved from GitHub, one file per draft id.
 * @returns {string[]} One message per missing or different body. Empty when all match.
 */
export function verifyPublished(bodies, publishedDir) {
  return Object.entries(bodies).flatMap(([id, body]) => {
    const file = join(publishedDir, `${id}.md`);
    if (!existsSync(file)) return [`${id}: ${file} is missing`];
    return canonical(readFileSync(file, 'utf8')) === canonical(body) ? [] : [`${id}: the text on GitHub differs from the approved draft`];
  });
}

const USAGE = `Usage: node check-epic.mjs <command> <drafts-dir>
  check   check epic.md and P<n>.md, then print the plan digest
  render  write rendered/<id>.md with issue numbers from numbers.json
  verify  compare the drafts, with numbers applied, to the bodies saved in published/<id>.md`;

/**
 * Command-line dispatch for `check`, `render` and `verify`.
 *
 * `check` prints each problem, then "PASS" or "FAIL", then the plan digest, even when
 * it fails. `render` writes `rendered/<id>.md` for each body. `verify` re-renders the
 * bodies from the drafts and compares them with `published/<id>.md`; it does not read
 * the files in `rendered/`. `render` and `verify` read `numbers.json` and throw if it
 * is missing.
 *
 * @param {string[]} argv Arguments after the script name: the command, then the drafts folder.
 * @returns {number} Process exit code: 0 pass, 1 problems found, 2 usage error.
 */
function main([command, dir]) {
  if (!['check', 'render', 'verify'].includes(command) || !dir) {
    console.error(USAGE);
    return 2;
  }
  const drafts = loadDrafts(dir);
  if (command === 'check') {
    const errors = checkEpic(drafts);
    errors.forEach((error) => console.log(`- ${error}`));
    console.log(errors.length ? `FAIL: ${errors.length} problem(s)` : `PASS: ${drafts.packages.length} package(s)`);
    console.log(`digest: ${planDigest(drafts)}`);
    return errors.length ? 1 : 0;
  }
  const bodies = renderBodies(drafts, JSON.parse(readFileSync(join(dir, 'numbers.json'), 'utf8')));
  if (command === 'render') {
    mkdirSync(join(dir, 'rendered'), { recursive: true });
    for (const [id, body] of Object.entries(bodies)) writeFileSync(join(dir, 'rendered', `${id}.md`), body);
    console.log(`Rendered ${Object.keys(bodies).length} bodies to ${join(dir, 'rendered')}`);
    return 0;
  }
  const errors = verifyPublished(bodies, join(dir, 'published'));
  errors.forEach((error) => console.log(`- ${error}`));
  console.log(errors.length ? 'FAIL' : 'PASS: GitHub matches the approved drafts');
  return errors.length ? 1 : 0;
}

// Runs the command line only when this file is executed directly. The test file imports
// the exported functions, and must not start the command line as a side effect.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
