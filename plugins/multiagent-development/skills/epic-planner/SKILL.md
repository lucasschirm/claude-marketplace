---
name: epic-planner
description: Use when a request starts new multi-step work on GitHub rather than a single bug fix — "create an epic", "create a feature", "open a feature issue", "plan this feature", "break this into tasks", "split this for agents", "scaffold the issues for X" — or when an existing epic must be re-planned because its packages conflict, are too big, or too many. Use it before writing any issue body.
---

# Create an Epic

Turn a request into one **epic** issue, a `feature/*` branch, and **work
packages**: sub-issues that each become one agent session and one pull request.

**Core principle: split by the context the work needs, not by the type of work
or by the smallest piece.** An agent pays to load context before its first edit,
and every PR pays again for review and CI. A split has to earn that back.

A single small change needs no epic: use the project's single-issue workflow, if it has one.
A defect goes through the project's bug workflow, not an epic.

## Fixed and flexible

| Fixed, every time | Your judgment |
|---|---|
| Draft, check, review, then create the issues | The strategy, or a mix, or one of your own |
| The two templates and their sections | How many packages; one is a valid answer |
| Tests and docs ship with the code they describe | Package size and how much runs in parallel |
| `feature/*` branch from the integration branch (default `dev`); package PRs target it | Whether a spike is worth it |
| The strategy and the rejected options are written down | How much context each brief needs |

## Workflow

Keep the drafts in a folder outside the repository (your scratch directory):
`epic.md`, `P1.md`, `P2.md`… Each starts with `# <issue title>`, followed by the
sections of its template: `.github/ISSUE_TEMPLATE/epic.md` or
`.github/ISSUE_TEMPLATE/development_task.md` in the repository. If the repository has
none, use the bundled defaults, [templates/epic.md](templates/epic.md) and
[templates/development_task.md](templates/development_task.md); the check script
does the same. Copy a package's `## Rules` block
unchanged; it is the one text every issue repeats.

### 1. Map
Read the code the request touches, including its tests and `docs/`. Search
GitHub for existing work. Write down: the areas involved, which files are needed
together, the patterns to copy, and **what you still do not know**.

Ask the user only what the code cannot answer and the plan depends on. For the
rest, choose a default and record it under **Assumptions**.

### 2. Resolve unknowns
For each unknown, ask: *could the answer change the split or a contract?*

- No → note it in the package that will meet it.
- Yes, and reading answers it → read.
- Yes, and only running code answers it → **spike**: [references/spikes.md](references/spikes.md).

### 3. Choose the strategy
Start from **one package** and split only for a reason you can name. Read
[references/strategies.md](references/strategies.md) for the full signals.

| What you see | Consider |
|---|---|
| It fits one session | Single package |
| Too big, and the parts need the same files | Sequential chain |
| User-facing, and connecting the layers is the risk | Vertical slices |
| Areas share little code and meet at a clear interface | Contract-first parallel |
| The same pattern repeats | Example, then batch |
| A rename or schema change breaks everything at once | Expand, migrate, remove |

Different parts of an epic can use different strategies. Size with
[references/sizing.md](references/sizing.md).

### 4. Challenge it
Answer each before drafting, and change the plan if an answer is weak:

- What breaks if I merge these two packages? If nothing, merge them.
- Which files would two agents both read or edit? Many means one package.
- Is any package only tests, only docs, or only one layer? Fold it into the
  package whose behaviour it serves, unless it stands alone.
- For each parallel pair: is the contract written precisely enough that neither
  agent has to read the other's code?

### 5. Draft
Write the epic, then the packages. [references/context-brief.md](references/context-brief.md)
covers what each package tells its agent;
[references/contracts.md](references/contracts.md) covers boundaries and
ownership. [references/examples.md](references/examples.md) has worked epics.

State each fact once. The epic holds what several packages need, a package holds
what only it needs, and the two link by id (`R1`, `C1`, `P1`).

### 6. Check and review
```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/epic-planner/scripts/check-epic.mjs" check <drafts-dir>
```
If `${CLAUDE_PLUGIN_ROOT}` is empty, use the path relative to this skill's folder
(`scripts/check-epic.mjs`). Run it from the repository root. Fix until it passes. Then run the independent review in
[references/review-loop.md](references/review-loop.md). It defines the loop, the
stop gate and when to re-plan. **Create nothing on GitHub before approval.**

### 7. Create
Follow [references/github.md](references/github.md): create the issues, link
them, cut the branch, and verify that GitHub holds the approved text.

### 8. Report
Tell the user: the epic link, the strategy and why, each package in one line
with its order, what can run in parallel, the assumptions to confirm, the review
result, and open Minors.

## When a plan changes later
A new decision, a wrong contract, or a package that turns out too big is a
re-plan of the **affected packages only**: update the drafts, run the check, run
one review of what changed, then update the issues.

## Common mistakes

| Mistake | Instead |
|---|---|
| One issue per layer: migration, service, UI, tests, docs | One package per outcome |
| Splitting because the list looks short | A short list is good |
| Parallel because it is possible | Parallel only across a written contract |
| Copying the epic's decisions into every package | Link by id; copies drift |
| Line numbers and full code listings in issues | Path and symbol; they survive edits |
| Parallel packages editing one docs page or index | One owner for the shared page |
