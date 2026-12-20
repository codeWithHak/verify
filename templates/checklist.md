# Triggered checks

Each item has a trigger you can read from the diff, a check, and the lesson behind it. Read the diff and check
only the items whose trigger matches. Add an item when a miss happens twice and a lint rule or test cannot catch
it. Remove an item once code enforces it.

| # | Trigger in the diff | Check | Behind it |
| --- | --- | --- | --- |
| 1 | A file passes the repo's size limit | Split it instead. | repo rule |
<!-- verify-setup adds one row per lesson in the repo's lessons file that a reviewer can check from a diff. -->
