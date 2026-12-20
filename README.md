# verify-loop

A verification loop for coding agents, as a Claude Code plugin. It lets you hand an agent a whole goal and get back
a change that proves itself: checks that block, a fresh-context review that cannot be skipped, and an evidence
report you read instead of the diff. It was built and proven on one repo first, then packaged here.

It sits on top of [pstack](https://github.com/cursor/plugins/tree/main/pstack) (Lauren Tan's skills): pstack
brings the thinking skills (`interrogate`, `blast-radius`, `correct`, `create-verification-skill`); this plugin
brings the enforcement.

## Install

```
claude plugin marketplace add cursor/plugins          # pstack, once per machine
claude plugin install pstack@cursor-plugins
claude plugin marketplace add codeWithHak/verify-loop  # this plugin (a private repo: needs GitHub access)
claude plugin install verify-loop@verify-loop
```

Then, in each repo: open Claude Code there and say "set up the verification loop" (the `verify-setup` skill). It
writes the repo's own parts and opens a pull request. The hooks do nothing in a repo until that is merged.

## What is in it

| Part | Where | Job |
| --- | --- | --- |
| `protect` hook | `hooks/protect.mjs`, `hooks/shell.mjs` | Refuses edits to the checks that judge a change, through the edit tools and the shell. Journeys may grow, not change. |
| `fast-checks` hook | `hooks/fast-checks.mjs` | When Claude ends a turn, runs the repo's fast checks for what changed. Three failed rounds: stop and bring the owner in. |
| `commit-gate` hook | `hooks/commit-gate.mjs` | A commit needs a `Verified:` line and passed checks on that exact change, in the worktree it runs in. |
| `review-nudge` hook | `hooks/review-nudge.mjs` | A builder subagent cannot start the reviewer; it ends with `REVIEW NEEDED: <folder> <base>`, and this hands that to the agent that started it. |
| Reviewer | `agents/verify-reviewer.md` | Reviews the diff with fresh context, proves findings, saves its report in `.verify/reviews/`. |
| Skills | `skills/` | `verify-setup` (once per repo), `define-done`, `ship-goal`, `learn-from-miss`. |
| Templates | `templates/` | What `verify-setup` copies into a repo: config, risk tiers, checklist, review rules, contract and evidence templates, the CI evidence check, the CLAUDE.md block, the verify skill skeleton. |

Each hook has three modes in the repo's `.verify/config.json`: `off`, `observe` (logs to `.verify/log/hooks.jsonl`,
blocks nothing) and `enforce`. A new repo starts in `observe`; switch to `enforce` once a real goal has run through
and the log shows no wrong block. `VERIFY_MODE=observe claude` relaxes one session.

A repo that still carries its own `.verify/hooks/` keeps them, and the plugin's hooks step aside there.

## Tests

```
npm test    # node --test, no dependencies: each hook fed the JSON Claude Code sends, in a throwaway repo
```

## Known gaps

- `protect` reads shell commands with a small reader, not a shell. `node -e`, `python -c`, `git apply`,
  `git stash pop`, `patch` and `$'...'` quoting can still change a protected file. CI and the reviewer are the
  backstop, and changes to protected paths are high risk.
- A file in `.verify/reviews/` proves a review was saved, not who wrote it.
- The hooks are tested with the JSON Claude Code documents for hooks; the Agent tool's response, read by
  `review-nudge`, is matched loosely.
- A config below the git top (one package of a monorepo) is found, and `protect` judges paths from there, but the
  fast checks match `when` against paths from the git top. Put `.verify/` at the git top.
