# Worked examples

Real epics from this repository, re-planned. They show the reasoning. Your epic
will differ, so do not copy the shape.

## Many areas: chat assistant (#5673)
**Request:** embed a chat page backed by a locked-down agent for each user.
**Was:** 12 planned issues, later 100 sub-issues.

| Part | Observation | Choice |
|---|---|---|
| Agent protocol | Unproven, and everything depends on it. It was replaced after the runner had merged, touching 68 files. | **Spike** first |
| Gateway + chat route | Small consumer, one flow, useless apart | One package |
| Turn runner, bridge | Both large, and both filled a session alone | Two packages, contract-first |
| Preview, dev, test environments | Same scripts and same tests | One package, example then batch |
| Production | Different hardening and different scripts | Its own package |
| Four builder packs, 400–500 lines each | Same shape, same two docs pages | One package |

**Lesson:** one epic, four strategies. The merges came from shared files and the
splits came from size.

## Wide change: number history per inmate (#4130)
**Request:** keep several identification numbers per person instead of one.
**Was:** 19 planned issues, then 91. Small follow-ups were later regrouped by
hand, up to six issues in one PR.

- A column moves to a new table and many readers depend on it: **expand, migrate,
  remove**.
- P1 adds the table, the sync hooks and the resolver together. They share one
  invariant, and it cannot be tested in pieces.
- The readers move in batches by area: search, imports, screens and reports.
- The last package drops the old columns and proves that no reader is left.

**Lesson:** the invariant decides the first package. Splitting table, hooks and
resolver would hand the same rule to three agents.

## Small and linear: scheduled jobs in tests (#3539)
**Request:** keep scheduled jobs off in e2e runs and trigger them by hand.
**Was:** 4 planned issues.

- 16 jobs get the same refactor, a trigger endpoint calls it, and specs use the
  endpoint. Each step reads the code of the step before.
- Merged PRs were about 3,000, 1,650 and 1,000 added lines, one after another.
- Reasonable: a **chain** of two. P1 is the refactor and the endpoint that proves
  it, P2 moves the specs.

**Lesson:** nothing here gains from parallel work, so do not invent any.
