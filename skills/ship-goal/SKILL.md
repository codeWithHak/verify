---
name: ship-goal
description: Take a finished change through the whole verification loop to a pull request, with proof, in a repo set up with the verify plugin. Use when the code for a goal is written and before saying it is done, fixed or ready.
---

# Ship a goal

Each stage has an output. Do them in order, and paste the output, not a summary of it. Three failed rounds on the
same stage: stop and tell the owner (`owner` in `.verify/config.json`) what fails and what you tried.

| Stage | Do | Output |
| --- | --- | --- |
| 1. Tier | Name the tier from `.verify/risk-tiers.md` | The tier, and the contract path if above low |
| 2. Fast checks | The commands under "checks" in `.verify/config.json`, and any CLAUDE.md adds | Each command and its result line |
| 3. Run it | The repo's own verify skill (`.claude/skills/verify-*`): the journeys, plus a new journey for new behavior | "N passed", screenshots for a visual change |
| 4. Break it | Break the new behavior on purpose, see the check go red, restore | What you broke and which check failed |
| 5. Review | Start the `verify:verify-reviewer` agent with the base ref and the contract path only. It saves its report in `.verify/reviews/` | Its findings; fix or answer every Important one |
| 6. Evidence | `.verify/evidence/<date>-<goal>.md` from the template (not for low risk) | The file |
| 7. Pull request | Commit with a `Verified:` line, push, open the pull request | The link |

## If you cannot start an agent

A builder that is itself a subagent has no tool to start the reviewer. Do stages 1 to 4 and 6, commit, and end your
report with one line per folder, exactly: `REVIEW NEEDED: <folder> <base ref>`. A hook hands that line to the agent
that started you, and it runs the reviewer. Do not review your own diff instead and call it the review. CI fails the
pull request while `.verify/reviews/` has no report for the change.

## If you started builders

Give each builder its own worktree, and its own test database and ports where the repo needs them. When a builder
returns a `REVIEW NEEDED:` line, a hook reminds you: start the reviewer on that folder before you merge its work,
send Important findings back to a builder, and review only the new diff after.

## Rules that keep the proof honest

- After a fix in stage 5, re-run only what the fix touched, and send the reviewer only the new diff.
- A failing check is never made green by changing the check. Protected files are in `.verify/config.json`.
- If a stage cannot run here (a live system, a paid API, a real account), write it under "Not checked" in the evidence.
  Do not leave it out and do not guess.
- pstack sits under this plugin: its `interrogate` skill is a second reviewer for high-risk changes and `blast-radius`
  is the way to state the one safety fact.
- Something broke, surprised you, or the owner corrected you: run `learn-from-miss` before the pull request.

Low risk (docs, `*.md`, copy, styling): stages 2 and 7 are enough, and it can pass without the owner reading it.
Everything else: the owner reads the evidence, and for high risk the diff too. The owner merges.
