---
name: Work package
about: One agent session and one pull request inside an epic
title: "[TASK] "
labels: enhancement
assignees: ''

---

## What this package delivers
<!-- The outcome, and how to see that it works. -->
{{deliverable}}

## Covers
<!-- Requirement ids from the epic, for example: R1, R3 -->
{{requirements}}

## Depends on
<!-- Packages that must be merged first, or "None". Must match the epic. -->
{{packages}}

## Context brief
<!-- What lets an agent start without exploring: the decisions that bind this
     package, the pattern to copy, the traps, and what not to open. -->
{{brief}}

## Files
<!-- Repository paths, no line numbers and no wildcards; a folder ends in "/".
     Suffixes: (new) if this package creates it, (from P1) if another does. -->

### Owns
<!-- Format: - `path` -->
{{owned paths}}

### Read first
<!-- Format: - `path` — `symbol`: why it matters -->
{{paths to read}}

## Contracts
<!-- "Provides C1", "Uses C2", or "None". The text lives in the epic. -->
{{contracts}}

## Acceptance criteria
<!-- Specific and verifiable. -->
- [ ] {{criterion}}

## Test cases
<!-- Tag each case (unit) or (e2e). For the backend, unit is the default and
     (e2e) is only for cases that need the running API: see
     the project's testing guide. -->
- [ ] (unit) {{case}}

## Rules

> **Workflow rules — do not deviate.**
>
> **Branch and pull request**
> - Cut this package's branch from the epic's **feature branch**, never from
>   `dev`, and name it `feature/<slug>-<package-slug>`.
> - Open the PR with **base = the feature branch**. It is merged into `dev`
>   once, at the end, by a human.
> - The PR body MUST include `Closes #<this-issue>`; `feature-issue-close.yml`
>   closes the issue on merge only when it is there.
> - Add this issue to the PR's **Development** field.
>
> **Boundaries**
> - Read the epic's Shared context and the contracts named above before the code.
> - Change only files under **Owns**. If the work needs another file, say so in
>   the PR body; if another package owns it, stop and report it first.
> - Never change a contract in a PR. Report the problem so the epic is updated
>   and its consumers are told.
>
> **Done means**
> - Tests ship in this PR, with the code they prove.
> - Docs for this package's behaviour ship in this PR. Edit an
>   index or a page only if it is listed under **Owns**.
> - The PR body has a `## Handoff` section: what later packages need to know that
>   is not in the epic, or "Nothing".
