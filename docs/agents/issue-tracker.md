# Issue tracker: GitHub Issues through `gh api`

Specs and tickets live as GitHub Issues in the repo they change. Use only `gh api`:
cloud sessions block `gh issue` and `gh pr`, and `gh api` works there and on the laptop.

`{owner}/{repo}` is filled in by `gh` from the current repo's remote. Run each command from
inside the repo, in Bash (Git Bash on the laptop): Windows PowerShell 5.1 mangles the quotes
in the `--jq` filters. Write endpoints without a leading slash (`repos/...`, `user/...`):
Git Bash turns `/user/...` into a file path. Labels are in `triage-labels.md`.

Specs and tickets from before 2027-01-01 are markdown files in `.scratch/`, kept as they were
written. What was still open has an issue here, and new work goes in GitHub Issues. Never start
work from a `Status:` line in `.scratch/`: some still say `ready-for-agent` or `in review`.

This repo is public. Never name the reference user, a client or a real customer in an issue.

## Ticket shape

```
## Outcome
What changes, written for a reader with no other context.

## Done when
- Checks that can each pass or fail. At most 5 lines.

## Out of scope
```

No file paths or code in specs or tickets. Never put client data in an issue: point to where
the data lives instead. On a public repo, no client names either.

Each ticket gets `ready-for-agent` or `ready-for-human` (who does it) and one `kind:` label
(what it is). A spec is a parent issue; its tickets are sub-issues.

## Read

List titles first, then read one issue.

```
gh api "repos/{owner}/{repo}/issues?state=open&per_page=100" --jq '.[] | select(.pull_request | not) | "#\(.number) \(.title) [\(.labels | map(.name) | join(", "))] \(.assignee.login // "unclaimed")"'
gh api "repos/{owner}/{repo}/issues?state=open&labels=ready-for-agent&per_page=100" --jq '.[] | select(.pull_request | not) | "#\(.number) \(.title)"'
gh api repos/{owner}/{repo}/issues/42 --jq '"#\(.number) \(.title)\n\(.body)"'
gh api repos/{owner}/{repo}/issues/42/comments --jq '.[] | "--- \(.user.login):\n\(.body)"'
```

## Create

Write the body to a file first, then:

```
gh api repos/{owner}/{repo}/issues -f title="Add login" -F body=@body.md -f "labels[]=ready-for-agent" -f "labels[]=kind:behaviour" --jq .number
```

## Label

```
gh api repos/{owner}/{repo}/issues/42/labels -f "labels[]=ready-for-agent" --jq '.[].name'
gh api -X DELETE repos/{owner}/{repo}/issues/42/labels/needs-triage --jq '.[].name'
```

## Claim

The assignee is the claim. Assign the issue to yourself before any work; skip issues someone
already has.

```
gh api repos/{owner}/{repo}/issues/42/assignees -f "assignees[]=$(gh api user --jq .login)" --jq '.assignees[].login'
```

## Sub-issue (spec and its tickets)

Sub-issue and blocked-by links take the issue's `id`, not its number.

```
gh api repos/{owner}/{repo}/issues/43 --jq .id
gh api repos/{owner}/{repo}/issues/42/sub_issues -F sub_issue_id=<id of 43> --jq .number
gh api repos/{owner}/{repo}/issues/42/sub_issues --jq '.[] | "#\(.number) \(.state) \(.title)"'
```

## Blocked by

Issue 44 is blocked by issue 43:

```
gh api repos/{owner}/{repo}/issues/44/dependencies/blocked_by -F issue_id=<id of 43> --jq .number
gh api repos/{owner}/{repo}/issues/44/dependencies/blocked_by --jq '.[] | "#\(.number) \(.state)"'
```

A ticket is unblocked when every issue it lists is closed.

## Comment

```
gh api repos/{owner}/{repo}/issues/42/comments -F body=@note.md --jq .html_url
```

To pause mid-ticket: push one `wip:` commit and leave a short resume note as a comment.

## Close

```
gh api -X PATCH repos/{owner}/{repo}/issues/42 -f state=closed -f state_reason=completed --jq .state
```

Use `state_reason=not_planned` for work that won't be done.

## When a skill says...

- **"Publish to the issue tracker"**: Create, with the ticket shape above.
- **"Fetch the relevant ticket"**: Read, including its comments.

## Wayfinding operations

Used by `/wayfinder`.

- **Map**: a parent issue (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: a sub-issue of the map, with the question in the body. Its type
  (`research`/`prototype`/`grilling`/`task`) is the first line of the body: `Type: research`.
- **Blocking**: blocked-by links.
- **Frontier**: open sub-issues of the map with no assignee and no open blocker; lowest number wins.
- **Claim**: assign it to yourself before any work.
- **Resolve**: comment the answer under an `## Answer` heading, close the issue, then add a
  pointer (gist and link) to the map's Decisions-so-far by editing the map's body:
  `gh api -X PATCH repos/{owner}/{repo}/issues/<map> -F body=@map.md`.
