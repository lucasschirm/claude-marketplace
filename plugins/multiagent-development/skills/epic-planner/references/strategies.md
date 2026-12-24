# Strategies

Pick per part of the epic. Every strategy ends up as package dependencies
(`after: P1`), which is all `multi-issue-manager` needs to run it.

If none fits, design your own. Record why these did not fit.

- [Single package](#single-package)
- [Sequential chain](#sequential-chain)
- [Vertical slices](#vertical-slices)
- [Contract-first parallel](#contract-first-parallel)
- [Example, then batch](#example-then-batch)
- [Expand, migrate, remove](#expand-migrate-remove)
- [Combining](#combining)
- [Recording the choice](#recording-the-choice)

## Single package
**Signals:** one area of the code, one reviewer could hold it, it fits the
limits in `sizing.md`.
**Strength:** no handoff, no contract, one review.
**Risk:** the agent runs out of context midway.
**Layout:** P1. The epic is still worth creating for its branch and record.

## Sequential chain
**Signals:** too big for one session, but the parts read or edit the same files.
Splitting it in parallel would create conflicts.
**Strength:** each agent builds on merged, tested code.
**Risk:** slow. The next agent rebuilds context it could have been given.
**Layout:** P1 → P2 → P3. Cut where the code is working and tested. Each PR's
`## Handoff` section feeds the next package.

## Vertical slices
**Signals:** a user-facing flow through several layers, and nobody is sure the
layers will connect.
**Strength:** the first slice proves the whole path while change is cheap.
**Risk:** slices that share files collide if run in parallel.
**Layout:** P1 is the thinnest path that works end to end. Later slices widen it
and depend on P1. Run them in parallel only if they own different files.

## Contract-first parallel
**Signals:** areas that share little code and meet at an interface you can write
down now: an endpoint, a type, an event, a file format.
**Strength:** real parallel work.
**Risk:** patches that pass alone and fail together. Extra agents add
coordination cost, so begin with two or three at a time.
**Layout:** contract in the epic. If the provider is quick, it goes first and the
consumers run in parallel after it. If it is slow, provider and consumers all
build at once against the contract. Then one package that owns the end-to-end proof. That can be the
last consumer. If you cannot write the contract exactly, use another strategy or
spike the interface.

## Example, then batch
**Signals:** the same shape repeats: environments, integrations, seeds, screens.
**Strength:** decisions are made once, then copied.
**Risk:** splitting the copies into one issue each multiplies review for no gain.
**Layout:** small copies → one package builds the first and then the rest.
Large copies → P1 builds the example, P2 does all the others. Split the batch
only when it exceeds one session.

## Expand, migrate, remove
**Signals:** a rename, a moved column, a changed signature with many callers.
**Strength:** the branch works after every merge.
**Risk:** forgetting the last step and keeping two ways forever.
**Layout:** P1 adds the new form beside the old. P2… move callers, batched by
area and parallel if the areas are separate. The last package removes the old
form and proves that no caller is left. If all callers fit in one session, this
is one package.

## Combining
Common shapes:

- A spike, then a single package.
- One slice first, then contract-first parallel once the path is proven.
- A chain for the core, with an example-then-batch tail.

## Recording the choice
In the epic's **Strategy** section:

1. The strategy for each part, and the observation that led to it.
2. The closest alternative and why it lost.
3. **Re-plan triggers:** what an implementer might find that makes this split
   wrong, for example "if the library cannot stream, P2 and P3 merge".
4. The estimated added lines of each package, to compare with its PR later.
