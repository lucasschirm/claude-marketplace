# Creating the issues on GitHub

Run this only after the review loop returned an approval. Set once:

```bash
R=$(gh repo view --json nameWithOwner -q .nameWithOwner); D=<drafts-dir>; SLUG=<kebab-case-name>
title() { head -1 "$1" | sed 's/^# //'; }
body() { tail -n +2 "$1"; }
```

If `gh` is missing and the GitHub MCP tools are available, do the same steps with `mcp__github__issue_write`,
`mcp__github__sub_issue_write` and `mcp__github__create_branch`. Dependencies and
the Development link have no MCP tool; list them for the user.

## 1. Pick the epic's type
```bash
gh api graphql -f owner="${R%/*}" -f name="${R#*/}" -f query='query($owner:String!,$name:String!){repository(owner:$owner,name:$name){issueTypes(first:20){nodes{name isEnabled}}}}' \
  --jq '.data.repository.issueTypes.nodes[] | select(.isEnabled) | .name'
```
Use `Epic` if it is listed, otherwise `Feature`. The title starts with `[EPIC]`
either way. Packages use the type `Task` and titles starting with `[TASK]`.

## 2. Create
Create the epic first, then every package. Keep the numbers in
`$D/numbers.json`, for example `{"epic": 100, "P1": 101}`. Write each number as
soon as you have it, so an interrupted run can continue without duplicates.

```bash
create() { # <draft file> <type>
  body "$1" > "$D/body.tmp"
  gh api "repos/$R/issues" -f title="$(title "$1")" -F body=@"$D/body.tmp" \
    -f type="$2" -f 'labels[]=enhancement' --jq '.number'
}
create "$D/epic.md" Epic     # or Feature
create "$D/P1.md" Task
```

## 3. Fill in the numbers
`render` replaces `P1` with `#101` everywhere and adds the parent link:

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/epic-planner/scripts/check-epic.mjs" render "$D"
for id in $(jq -r 'keys[]' "$D/numbers.json"); do
  gh issue edit "$(jq -r --arg i "$id" '.[$i]' "$D/numbers.json")" -R "$R" --body-file "$D/rendered/$id.md"
done
```

## 4. Link
The sub-issue and dependency endpoints take the issue's database **id**, not its
number:

```bash
dbid() { gh api "repos/$R/issues/$1" --jq .id; }
gh api "repos/$R/issues/<epic>/sub_issues" -F sub_issue_id="$(dbid <package>)"
gh api "repos/$R/issues/<package>/dependencies/blocked_by" -F issue_id="$(dbid <blocker>)"
```

Add external prerequisites as blockers of the first packages.

## 5. Branch
Set `BASE` to the repository's integration branch; it defaults to `dev`.

```bash
gh issue develop <epic> -R "$R" --base "${BASE:-dev}" --name "feature/$SLUG"
```
This creates the branch and links it to the epic. Keep the `feature/` prefix:
`feature-issue-close.yml` and the conflict workflow match on it.

## 6. Verify
```bash
mkdir -p "$D/published"
for id in $(jq -r 'keys[]' "$D/numbers.json"); do
  gh issue view "$(jq -r --arg i "$id" '.[$i]' "$D/numbers.json")" -R "$R" --json body --jq .body > "$D/published/$id.md"
done
node "${CLAUDE_PLUGIN_ROOT}/skills/epic-planner/scripts/check-epic.mjs" verify "$D"
gh api "repos/$R/issues/<epic>/sub_issues" --jq '.[] | "\(.number) \(.title)"'
```
Repair any difference before you report.

## Changing the plan later
Edit the drafts, never the issue directly. Then check, review what changed,
render, update the changed issues and verify. If the drafts are gone, rebuild
them from the issue bodies: put the title back as the first line, remove the
"Part of" line, and turn the numbers back into package ids.

## Good to know
- `update-feature-progress.yml` ticks `- [ ] #<number>` lines in the epic when a
  package closes. The epic's list format exists for that.
- Label names: run `gh label list`.
