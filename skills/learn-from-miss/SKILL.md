---
name: learn-from-miss
description: Turn a mistake into something that stops it happening again. Use when a bug reached the owner or production, a check passed that should have failed, or the owner corrected the same thing twice.
---

# Learn from a miss

A miss is paid for once. Find the strongest place that can hold the rule, and only fall to the next one when the
one above truly cannot. This is the correction ladder from pstack's `correct` skill.

1. **Reproduce it** in a test or journey that fails for the real reason. No reproduction, no fix.
2. **Name what let it through**: which stage of the loop should have caught it, and why it did not.
3. **Hold the rule at the highest rung that works:**

   | Rung | Means | Example |
   | --- | --- | --- |
   | Design | Change the code so the mistake cannot be written | Routes send plain JSON, so nothing can send unlabelled gzip |
   | Type | The compiler refuses it | An answer type must carry the field the page needs |
   | Lint or script | A rule fails the build | A file-length check |
   | Test or journey | A check goes red | A journey that reloads the page and checks the saved value |
   | Checklist | A triggered item in `.verify/checklist.md` | "Diff touches the token cache: run it signed in" |
   | Hook | A rule in `.verify/config.json` (protected path, check) | A new fast check for a folder |
   | Prose | One entry in the repo's lessons file | Only when nothing above can hold it |

4. **Prove the new check**: it fails on the old code and passes on the fix.
5. **Prune**: if the new check makes an older lesson or checklist item unnecessary, remove that one. The lessons file
   stays short.
6. Say in the evidence report which rung you chose and why not the one above it.
