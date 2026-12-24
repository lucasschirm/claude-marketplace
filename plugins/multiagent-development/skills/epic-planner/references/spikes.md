# Spikes

A spike is throwaway code that answers one question. Its product is the answer.

## When
Spike when the answer could change the split or a contract, and reading cannot
settle it:

- An unproven library, protocol or external system.
- A size you cannot estimate because the change may ripple.
- Two strategies that look equally good.
- A performance or concurrency limit that decides the design.

Do not spike to confirm what the code or documentation already says.

You may run **one** spike per epic on your own. With several candidates, pick the
one whose answer changes the split most, and list the rest under **Assumptions**
with the package that settles each. Ask the user before a second,
and say what the first one left open.

## How
Dispatch one subagent with `isolation: "worktree"`, from the commit you mapped:

```
You are running a throwaway spike. Your product is an answer, not code.

Question: <one question, answerable with evidence>
Why it matters: <the planning decision it settles>
Start from: <paths and symbols already found>
Stop when: the question is answered, or after <limit, e.g. 40 tool calls>.

Write the least code that produces evidence. Skip tests, docs and polish.
Run it: reading alone is not an answer. Do not commit, push, open a PR or
write to GitHub. Do not install a database; use `requestdb` if you need one.

Report in under 400 words:
1. Answer: yes / no / partly, with the command and output that show it.
2. Files a real implementation would touch, and which are read together.
3. Surprises: anything that contradicts the assumptions above.
4. Size: rough added lines for the real thing, and what drives it.
5. Contract: the interface that worked, with exact names and types.
6. Suggested split, in one or two sentences.
7. Not tested: what you still do not know.
```

## After
- Put the answer, surprises and rejected routes in the epic's **Shared
  context**, and the interface in **Contracts**.
- Remove the worktree. The code is not merged or handed over; an implementer who
  receives it inherits its shortcuts.
- Partly answered? Plan so the first package settles the rest, and make it a
  re-plan trigger.
