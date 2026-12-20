## Verification (required)

The loop is described in `.verify/README.md` (verify-loop plugin). Hooks run the fast checks when you end a turn
and before each commit (in the folder the commit runs in), and refuse edits to the checks themselves.

**Done means all of these, with the output shown**

1. The fast checks pass (`.verify/config.json`, "checks"). Paste the command and its result.
2. You ran the change, not only its tests: the `VERIFY_SKILL` skill. Say plainly what you could not run.
3. A reviewer with fresh context (`verify-loop:verify-reviewer`) read the diff against `REVIEW.md` and
   `.verify/checklist.md`, saved its report in `.verify/reviews/`, and every Important finding is fixed or
   answered. A subagent that cannot start the reviewer ends with `REVIEW NEEDED: <folder> <base>`.
4. An evidence report is in `.verify/evidence/` (not needed for low risk). The tier is in `.verify/risk-tiers.md`.

**Rules**

- Never say done, fixed or passing without the output that proves it.
- Write the test first and watch it fail. For a bug, reproduce it before you fix it.
- Do not edit a protected check to get green (`.verify/config.json` lists them). If a check is wrong, stop and ask.
- Do not skip a flaky test, add a sleep, or retry until it passes. Find the cause or ask.
- Three failed rounds on the same check: stop and tell OWNER_NAME what fails and what you tried.
- Every commit message ends with a `Verified:` line that says how it was checked. `none` needs a reason.
- A goal above low risk starts with a done contract (`verify-loop:define-done`) that OWNER_NAME approves, and ends
  with `verify-loop:ship-goal`. A miss goes through `verify-loop:learn-from-miss`.
