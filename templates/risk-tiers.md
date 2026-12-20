# Risk tiers

The change sets the tier, not who wrote it. When a change touches paths in two tiers, the higher one wins. Start
strict and loosen with evidence.

| Tier | What it covers | What OWNER_NAME does |
| --- | --- | --- |
| Low | `docs/`, `*.md`, copy and text changes, styling with no logic change | Nothing. It may merge on green checks. |
| Medium | Ordinary code that only reads or shows data | Reads the evidence report. |
| High | Everything in the list below | Reads the code and approves. |

## High risk, always OWNER_NAME

<!-- verify-setup fills this from the repo. Typical rows: -->
- Sign-in, tokens, secrets, permissions.
- Deploys and infrastructure: `.github/workflows/`, Dockerfiles, setup scripts.
- Database migrations.
- Anything that writes to a live system or messages a real person.
- The verification loop itself: `.verify/`, `REVIEW.md`, `.claude/settings.json`, the journeys.
