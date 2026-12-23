# Context brief

The brief gives an agent what you learned while mapping, so it can begin with
the first edit instead of a search. Test it by asking: *with only the epic and
this issue, what would the agent have to guess or go looking for?*

## Where things go

| Fact | Place |
|---|---|
| Binds several packages | Epic, **Shared context** |
| Crosses a boundary | Epic, **Contracts** |
| Needed by one package | That package's **Context brief** |
| A file worth opening | **Read first**, with the symbol and the reason |
| Already in the project's rules or `docs/` | Link to it |

## What a brief contains
1. **Starting point:** what exists today and how the relevant part works, in two
   to five sentences.
2. **Pattern to copy:** the closest existing example.
3. **Decisions already made** that would be tempting to reopen.
4. **Traps:** behaviour that surprised you and would surprise the next agent.
5. **Not needed:** nearby code that looks relevant and is not.
6. **Skills to load**, if a specific one applies.

Describe outcomes and constraints. Leave the implementation to the agent, which
will see details you did not.

## Read first
Three to eight entries, in reading order. More than that usually means the
package is too big or the list is a search result.

Use a path and a symbol. The checker rejects line numbers because they go stale
with the next merge.

## Example

> `RecordEventPollerService` reads `sys_record_events` with a cursor that lags
> two seconds behind now. Copy that shape for the new poller.
>
> Decided: one poller per table, not a shared one (see Shared context).
>
> Trap: rows become visible out of order, so advancing the cursor to the newest
> row loses events silently. `.claude/rules/<topic>.md` has the
> checklist.
>
> Not needed: `realtime/`, which only consumes the result.
