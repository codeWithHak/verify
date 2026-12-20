---
name: verify-setup
description: Fit the verify-loop plugin to a repo, once. Writes .verify/ (config, risk tiers, checklist, templates), REVIEW.md, the CLAUDE.md block, the CI evidence job, and the repo's own verify skill with its first journeys. Use when a repo has no .verify/config.json and its owner wants the verification loop there.
---

# Set up the verification loop in a repo

The plugin brings the parts that are the same everywhere: the hooks, the reviewer, define-done, ship-goal and
learn-from-miss. This skill writes the parts that belong to one repo. Templates are in
`${CLAUDE_PLUGIN_ROOT}/templates/`. Work on a branch and finish with a pull request; the owner reads all of it,
because the loop itself is high risk.

The only hard part in any repo is step 4: running the thing for real, signed in, with no real data. Spend the time
there.

## 1. Audit (read only, say what you found)

- What runs: web app, API, CLI, jobs, flows. How it is built, started and deployed. What a merge to the default
  branch does (a deploy?).
- The checks that exist: lint, format, types, unit tests, e2e, size limits. The exact commands, and which ones CI
  runs. Run each once and record the result. A check that cannot run here (no database, no key) is a finding.
- Lessons, decisions and known gaps the repo already keeps (CLAUDE.md, `docs/`), and its owner's name.
- What a person can only see in the running thing (sign-in, live data, other services), and what it calls.

Show the owner the audit in a few lines and name what you will build, then go on.

## 2. Config and tiers

- Copy `templates/config.json` to `.verify/config.json` **at the git top level** (the hooks look there and in the
  project folder). Set `owner`; one entry under `checks` per part of the
  repo (`when` = its folders, `run` = its fast checks chained with `&&`, `cwd` if it lives in a subfolder,
  `needs`/`setup` when a fresh worktree must install first). Keep each check under a few minutes.
- `protected`: the journeys folder, `.verify/hooks/`, `.verify/` config files, `REVIEW.md`, CI workflows, `.claude/settings.json`.
  `growOnly`: the journeys folder. `lowRisk`: docs and `*.md` unless the repo deploys from them.
- `lowRisk` never covers a protected file: `check-evidence.mjs` treats `REVIEW.md` and the checklist as above low
  risk even though they are `*.md`.
- If the repo's tests are not JavaScript or Python, set `weakens` to a regex for that stack's skip and only marks.
- **Start with every hook in `observe`** (the template does), except `reviewNudge`. They switch to `enforce` after
  the first real goal has run through the loop and `.verify/log/hooks.jsonl` shows no wrong block.
- Copy and fill `templates/risk-tiers.md` (the high-risk list from the audit: auth, deploys, migrations, anything
  that writes to a live system or messages a person) and `templates/checklist.md` (one row per existing lesson a
  reviewer can check from a diff; leave out what a test already holds).
- Copy `templates/contract-TEMPLATE.md` to `.verify/contracts/TEMPLATE.md`, `templates/evidence-TEMPLATE.md` to
  `.verify/evidence/TEMPLATE.md`, `templates/check-evidence.mjs` to `.verify/check-evidence.mjs`, and create
  `.verify/reviews/` with a one-line `README.md`. Add `templates/gitignore.txt` to `.gitignore`.
- Copy `templates/REVIEW.md` to `REVIEW.md` and write its "Failure here looks like" line from the audit.

## 3. Settings, CLAUDE.md and CI

- Merge `templates/settings.json` into `.claude/settings.json`, so every session in this repo (a teammate, a
  fresh machine, a cloud session) loads pstack and this plugin. Without it the hooks run only where someone
  installed the plugin by hand.
- Add `templates/claude-md-block.md` to CLAUDE.md (fill `OWNER_NAME` and `VERIFY_SKILL`). Keep the repo's own rules.
- Add the job in `templates/ci-evidence.yml` to the pull request workflow. If CI does not yet run a check that the
  audit found, add it; CI is the backstop for anything the hooks miss.
- Write `.verify/README.md`: one table of what is where, the modes, how the owner unlocks a protected file
  (`touch .verify/unlock` in their own terminal), and the repo's known gaps.

## 4. The repo's own verify skill and first journeys

Write `.claude/skills/verify-<repo>/SKILL.md` from `templates/verify-skill.md`. If pstack is installed, follow its
`create-verification-skill` for the shape. The rules:

- **Run the real thing, with stand-ins only at its edges.** Fake the outside world (the sign-in provider, third
  party APIs, a paid model) at the network boundary, so the repo's own code runs unchanged and needs no test
  switch. For a web app, Playwright with `page.route` for browser calls and a small local stand-in server for
  server-side calls. For an API, start it and call it over HTTP. For a job or flow, run it against a stand-in of
  what it reads and assert what it would have written.
- **Made-up people and data only.** Never a real account, token or record.
- **Three to five first journeys**, the paths a person uses most, each ending with "no unexpected call went out".
  Run them, then break the behavior each covers and watch it go red.
- A feature map: one row per feature, the journey that proves it, and what it cannot show.
- If the repo cannot run here at all (needs a tenant, a device, a licence), write the skill anyway with what can
  run, and list the rest under "cannot be checked here" for the owner.

## 5. Prove the setup, then hand over

- Run every `checks.*.run` command by hand, in its `cwd`, and paste each result. (The Stop hook runs only the
  checks whose `when` folders changed, so a setup branch alone runs none.)
- Prove each hook fires: feed it a payload it must refuse, with `VERIFY_MODE=enforce`, and expect exit 2. For
  example `echo '{"tool_name":"Write","tool_input":{"file_path":"'$PWD'/.verify/config.json","content":"{}"}}' |
  VERIFY_MODE=enforce CLAUDE_PROJECT_DIR=$PWD node ${CLAUDE_PLUGIN_ROOT}/hooks/protect.mjs; echo $?`. Do the same
  for a commit with no `Verified:` line (`commit-gate.mjs`). Exit 0 here means the hooks are not active.
- Run the new journeys. Run `node .verify/check-evidence.mjs origin/<default branch>` on the branch.
- Start `verify-loop:verify-reviewer` on the branch. Fix every Important finding.
- Write the evidence report for the setup itself, commit with a `Verified:` line, push, open the pull request.
- Tell the owner: what is checked now, what is not, and the switch to `enforce` after the first goal.
