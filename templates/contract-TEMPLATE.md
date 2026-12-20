# Done contract: <goal>

Copy this file to `.verify/contracts/<date>-<goal>.md`. Low-risk goals (see `../risk-tiers.md`) do not need one.
OWNER_NAME approves it before the build starts. After that, the tests written from it are locked.

**Goal and direction:** what should be true for the person using it, and the approach OWNER_NAME prefers.

**Journeys:** each one as steps and the result the person sees. Include the ways it goes wrong
(not signed in, the upstream service answers an error, an empty list).

**Examples:** exact inputs and outputs. "An order with no items shows the empty state, not an error."

**Invariants:** what must always hold. "Sign-out leaves nothing cached." "Submitting twice by a double
click makes one record."

**Non-goals:** what not to build or touch.

**Risk tier:** low, medium or high, with the path that sets it.

**Cannot be checked here:** what needs a live system, so OWNER_NAME checks it themselves.
