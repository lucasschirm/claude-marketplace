# Review loop and stop gate

Two gates. The script covers what can be checked mechanically. An independent
reviewer covers what needs judgment. The loop is short on purpose: if it does not
settle, the plan is wrong and more patching will not fix it.

## The loop

1. **Script.** `check-epic.mjs check <drafts-dir>` passes. Run it again before
   every reviewer run.
2. **Reviewer A**, a fresh `epic-plan-reviewer` agent, reads everything.
   Dispatch reviewers with the Agent/Task tool, using `subagent_type`
   `lsc-multiagent-development:epic-plan-reviewer` (plain `epic-plan-reviewer`
   if the agent is loaded from `.claude/agents`).
3. **You verify each finding against the code**, then fix it or reject it with
   evidence. Do not accept a finding because a reviewer said so.
4. **Reviewer A again** (send a message to the same agent) checks the fixes and
   the rejections. Skip this run if A found no Blocker or Major.
5. **Reviewer B**, another fresh `epic-plan-reviewer` agent, reads everything. Do not
   tell B what A found. If B finds a Blocker or Major, fix it and send the result
   back to B.

With one or two packages, Reviewer A alone is enough.

### Dispatch prompt
```
Review the epic drafts in <absolute drafts-dir>.
Repository: <absolute path>, at commit <sha>.
Plan digest: <digest printed by the script>.
```
Add nothing about your reasoning or your doubts. If the drafts do not explain
themselves, that is a finding.

For a return visit, list each finding as fixed (where) or rejected (evidence),
with the new digest.

## Severity

| Level | Meaning | Needs another reviewer run |
|---|---|---|
| **Blocker** | A package cannot be built, or two packages contradict each other | Yes |
| **Major** | An agent would build the wrong thing, miss a requirement, or have to guess | Yes |
| **Minor** | Would not change what gets built | No |

Fix Minors when you agree, then rerun the script.

## Stop gate: approved
All four:

- [ ] The script passes on the final drafts.
- [ ] The last reviewer read every draft and returned `APPROVED`.
- [ ] That reviewer accepted every rejected finding.
- [ ] The digest it approved equals the digest of the final drafts.

The digest covers every epic section that binds the plan (all but the two
introductions, Open questions, Review status and Branch) and each package's
Covers, Depends on, Files, Contracts and Acceptance criteria. If it changed, the approval is void:
send the change to the last reviewer. Wording elsewhere leaves it unchanged.

## Stop gate: re-plan
Stop patching when **any** of these is true:

- Four reviewer runs are used without approval.
- A finding you fixed comes back.
- A fix creates a new Blocker or Major.

Then find the cause and act on it:

| Cause | Action |
|---|---|
| A fact nobody has | Spike it (`spikes.md`) |
| Packages keep contradicting each other | Merge them, or change strategy |
| A product decision nobody made | Ask the user |
| Findings about detail the implementer can settle | Remove the detail |

You get **one** re-plan, with a new count of four and fresh reviewers. If that
also fails, create nothing: show the user the open findings, what you tried, and
the decision you need.

A new decision from the user during the loop is new input, not a failed run.
Update the drafts and restart the count.

## After approval
Fill in the epic's **Review status**, which is outside the digest:

> Approved after 3 reviewer runs, digest `a1b2c3d4e5f6`, code at `234790a`.
> Open Minors: none.

When the plan changes during implementation, run the script and one fresh
reviewer on the changed packages and their neighbours, not the whole loop.

## What approval means
Independent readers found nothing that would mislead an implementer. It does not
prove the design works. The first merged package does that, so watch it for the
re-plan triggers.
