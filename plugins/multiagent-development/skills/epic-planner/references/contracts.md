# Contracts and ownership

A contract lets two agents work without reading each other's code. If an agent
would still have to look, the contract is incomplete, or the packages belong
together.

## Writing one
In the epic's **Contracts** section:

```md
### C1 — Chat ticket endpoint

Provider: P1
Consumers: P2, P3

`POST /chat-gateway/ticket` → `201 { ticket: string; expiresAt: string }`
- Requires a session. `401` without one, `403` without the `chat` role.
- A ticket works once and expires after 60 seconds.
- Type `ChatTicketResponse` in `shared/src/types/chat.types.ts`.
```

Cover what a consumer could get wrong: exact names and paths, types and
nullability, errors, permissions, order and timing, and who creates the shared
file.

Write only what crosses the boundary. How the provider works inside is its own
business.

## Shared types
When both sides compile against one file, choose one:

- The provider goes first, if it is quick. This is the simplest.
- The type goes into the epic in full and each package creates the file with
  exactly that content. Identical files merge cleanly. List the file as owned by
  the provider and tell the consumers in their briefs.

## Ownership
- **Owns** lists every path a package edits, including specs and docs. Name a
  folder only when the package owns nearly all of it; `backend/test/` claims every
  spec in the repository. For a new file whose exact name is not known yet, give
  a descriptive one: `backend/migrations/add_system_timezone.js` (new).
- Packages that can run in parallel may not own the same path. The checker
  enforces this. Ordered packages may.
- Among **parallel** packages, files everyone wants to touch (`docs/README.md`, a boundary `AGENTS.md`,
  `app.module.ts`, `ci.yml`, a shared docs page) get **one** owner, usually the
  last package. The others put what it needs in their `## Handoff`. In a
  chain, each package updates the shared page itself.

## When a contract is wrong
The implementer stops and reports it. The planner updates the epic first, then
tells every consumer, then the work continues. A contract changed quietly inside
a PR is how patches pass alone and fail together.
