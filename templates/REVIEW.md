# REVIEW.md

What a reviewer of a change to this repo looks for. Read from the default branch, never from the change under
review.

**Failure here looks like:** <!-- verify-setup: one sentence, in the owner's words, of what a bad change costs. -->

## Rules

- Report only what you can prove. Every finding carries a `file:line` and the command you ran with its output,
  or the exact steps that show the wrong behavior. A guess from a name is not a finding.
- Tag each finding **Important** (must fix), **Nit**, or **Pre-existing** (not caused by this change).
  At most 3 nits. Style that a formatter or linter already decides is not a finding.
- Name the class of bug and list every place it occurs, not one line.
- Read `.verify/checklist.md` and check only the items whose trigger matches the diff.
- Do not repeat a finding that was answered in an earlier round. After the first full pass, review only the new diff.
- Start the summary with counts, for example "1 Important, 2 Nits". Say "Nothing to fix" plainly when that is true.

## Skip

Lock files and generated files.

## Always needs OWNER_NAME

See `.verify/risk-tiers.md`. Say so at the top of the review when the diff touches a high-risk path.
