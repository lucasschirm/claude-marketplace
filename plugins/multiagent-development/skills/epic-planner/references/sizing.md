# Sizing

These numbers describe today's models in this repository. They are starting
points, not rules. Update them when you have better ones.

## Current limits (measured December 2026)

| Guide | Value |
|---|---|
| Comfortable package | one code area, about 1,500–4,000 added lines including tests |
| Too small on its own | under about 500 added lines, when a neighbour reads the same files |
| Probably too big | above about 5,000 added lines, or above 1,500 when it spans areas that share no files |
| Agents in parallel | two or three to begin with |

Generated files, seeds and lockfiles add lines without adding context, so count
them lightly. A small change in code that is hard to understand can fill a
session, so count it heavily.

## Why: 25 implementer sessions of epic #5673
- About 100k tokens were loaded before the first message.
- The first direct file edit came at a median of ~253k tokens. This is an upper
  bound, because some edits were made by subagents or shell commands.
- Compaction happened near 365k tokens, in 18 of the 25 sessions.
- Reviews took about half of all cached tokens read, at 3.6 review runs per
  session. Fewer PRs saves more than faster orientation does.
- Four near-identical packages of 400–500 lines took 15% of cached tokens read
  and 13 review runs.

So both directions cost: small packages repeat orientation and review, and
oversized ones lose what they read.

## Estimating
1. List the files the package must read and edit.
2. Compare it with a merged PR of similar shape:
   `gh pr list --state merged --search "<area>" --json number,title,additions,changedFiles`
3. If the estimate could be wrong by more than double, that is an unknown. See
   `spikes.md`.

## Updating
After an epic is delivered, compare each package's estimate with its PR: added
lines, review rounds, and whether the session compacted. Change the table when
several packages point the same way, and keep the date current. Recheck it when
the implementing model changes.
