---
name: define-done
description: Turn a goal from the owner into a done contract before any code is written. Use at the start of every goal above low risk, and when a goal is vague enough that "done" could be argued either way.
---

# Define done

A goal becomes work an agent can finish alone only when "done" is written down first. The contract is short and
the owner approves it once; after that the agent does not come back with questions the contract answers.

1. Read `.verify/risk-tiers.md` and name the tier. Low risk needs no contract: say so and start.
2. Read what bears on the goal: the repo's lessons and decisions (CLAUDE.md names where they live), and the rows of
   the feature map in the repo's verify skill (`.claude/skills/verify-*`) that the goal touches.
3. Copy `.verify/contracts/TEMPLATE.md` to `.verify/contracts/<date>-<goal>.md` and fill it in:
   - The goal in the owner's words, and what is out of scope.
   - Each acceptance check as something that passes or fails: a journey ("signed in, on the orders page, the new
     order shows first"), a unit test, or a command with its expected output. "Works well" is not a check.
   - The one fact that makes the change safe, and how it will be proven.
   - What cannot be checked here and needs the owner on a live system.
4. Write the failing journey or test for each acceptance check now, and watch it fail. A check that passes before
   the work starts is checking nothing.
5. Show the owner the contract and wait for their yes. A change to the contract later goes back to the owner.

Then build, and finish with the `verify-loop:ship-goal` skill.
