# Evidence: <goal>

OWNER_NAME reads this instead of the diff. Copy to `.verify/evidence/<date>-<goal>.md`. Paste real output, not a summary of it.

**Result:** for example "3 of 3 journeys pass. 0 open Important findings. 2 rounds."

**Checks run:** each command, its exit status and the lines that matter.

**Ran it:** what was driven in the running app, signed in or not, with screenshots or response output.

**Break-it check:** which behavior was broken on purpose, and which test went red.

**The one fact this is safe because of:** state it, and how far it was proven:
pointed at the line, ran it, or reproduced it in the running app.

**Review:** counts by tag, and how each Important finding was resolved.

**What these checks would miss:** said plainly.

**Not checked, and why:** what needs a live system or OWNER_NAME's own sign-in.

**Risk tier and how to undo it:** the tier, and the revert step.
