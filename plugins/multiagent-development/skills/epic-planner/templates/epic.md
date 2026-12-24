---
name: Epic
about: A feature or capability delivered as one or more agent-sized work packages
title: "[EPIC] "
labels: enhancement
assignees: ''

---

## Original request
<!-- The user's words, verbatim, with every line in a `>` quote so that headings
     inside it are not read as sections. Add the user's later answers here too. -->
{{request}}

## What we're building
<!-- What will exist after this ships that does not exist today. Name the
     tables, screens, endpoints and commands users will see. -->
{{what}}

## Why we're building it
<!-- The problem, who benefits, and the cost of not doing it. -->
{{why}}

## Requirements
<!-- One verifiable outcome per line. Each is covered by exactly one package. A
     rule that binds several packages belongs in Shared context instead.
     Format: - **R1** — outcome -->
{{requirements}}

## Shared context
<!-- What every package needs and would otherwise rediscover: decisions and
     their reasons, rejected options, traps, spike answers. Name the commit the
     code was read at. -->
{{context}}

## Assumptions
<!-- Defaults you chose instead of asking, and unknowns you could not settle, each
     with the package that confirms it. "None" if there are none. -->
{{assumptions}}

## Strategy
<!-- The strategy chosen for each part, why it fits, what was rejected and why,
     what would trigger a re-plan, and each package's estimated added lines. -->
{{strategy}}

## Contracts
<!-- Names, types, paths and variables that cross a package boundary. Write
     "None" if nothing crosses one. Format for each:
     ### C1 — name
     Provider: P1
     Consumers: P2, P3
     then the exact contract. -->
{{contracts}}

## Packages
<!-- The only place the order is shown for the whole epic. GitHub Actions ticks
     a line when its issue closes, so keep the format:
     - [ ] P1 — title (after: none) -->
{{packages}}

## External prerequisites
<!-- Issues that must be in `dev` first, and things only a person can provide
     (keys, DNS, access), each with the package that needs it. Or "None". -->
{{prerequisites}}

## Out of scope
<!-- What a reader might expect here but will not get, or "None". -->
{{out of scope}}

## Open questions
<!-- Must be "None" before the review starts. -->
{{questions}}

## Review status
<!-- "Not reviewed yet" while drafting. Then: result, reviewer runs, plan digest,
     open Minor findings. -->
{{review status}}

## Branch
<!-- Keep the `feature/` prefix: CI workflows match on it. -->
Feature branch: `feature/{{slug}}` (cut from `dev`)
