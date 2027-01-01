# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

`ready-for-agent` or `ready-for-human` decides who does a ticket, whatever kind of work it is.

## Kind labels

Each ticket carries one. They describe the work, for filtering; they never decide who does it.

| Label            | Meaning                                                          |
| ---------------- | ---------------------------------------------------------------- |
| `kind:behaviour` | Changes behaviour: test first, and CI's test-first job checks it |
| `kind:refactor`  | No behaviour change                                              |
| `kind:chore`     | Config, tooling, upkeep                                          |
| `kind:docs`      | Docs only                                                        |

## Learn label

`learn` marks a correction. A repeat is linked to the same issue, so "made twice" is a count.

A `learn` issue filed in a Project repo whose lesson is shared moves to Home's tracker with `scripts/learn-transfer.ps1`, run in Home.
