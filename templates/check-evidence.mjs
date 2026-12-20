// A change above low risk needs an evidence report and a fresh-context review (CLAUDE.md, "Done means", rules 3
// and 4). This makes both rules a check: it compares the branch with its base and looks for a new or changed file
// in .verify/evidence/ and one in .verify/reviews/ (the verify-reviewer agent writes it).
// Mode comes from .verify/config.json (modes.evidence): "observe" warns and passes, "enforce" fails.
// Usage: node .verify/check-evidence.mjs [base-ref]   (default origin/main)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const base = process.argv[2] ?? "origin/main";
const config = JSON.parse(readFileSync(".verify/config.json", "utf8"));
const mode = process.env.VERIFY_MODE ?? config.modes?.evidence ?? "observe";

/** A rule is a folder ("docs/") or a suffix ("*.md"). */
const isLowRisk = (path, rules) => rules.some((r) => (r.startsWith("*") ? path.endsWith(r.slice(1)) : path.startsWith(r)));

const changed = execFileSync("git", ["diff", "--name-only", "--diff-filter=d", `${base}...HEAD`], { encoding: "utf8" })
  .split("\n")
  .filter(Boolean);
// A protected file (REVIEW.md, the checklist) is never low risk, even when it is a *.md file.
const risky = changed.filter((p) => !isLowRisk(p, config.lowRisk ?? []) || isLowRisk(p, config.protected ?? []));
const inFolder = (dir) => changed.filter((p) => p.startsWith(dir) && !/(TEMPLATE|README)\.md$/.test(p));
const evidence = inFolder(".verify/evidence/");
const reviews = inFolder(".verify/reviews/");

if (mode === "off" || risky.length === 0) {
  console.log(risky.length === 0 ? "Low risk change: no evidence report or review needed." : "Not checked (mode off).");
  process.exit(0);
}
const missing = [
  evidence.length === 0 && "no report in .verify/evidence/ (copy .verify/evidence/TEMPLATE.md)",
  reviews.length === 0 && "no review in .verify/reviews/ (start the verify-reviewer agent; it saves one)",
].filter(Boolean);
if (missing.length === 0) {
  console.log(`Evidence: ${evidence.join(", ")}\nReview: ${reviews.join(", ")}`);
  process.exit(0);
}
const message = `This change is above low risk (${risky.slice(0, 5).join(", ")}${risky.length > 5 ? ", ..." : ""}) and has ${missing.join(" and ")}.`;
if (mode === "enforce") {
  console.error(message);
  process.exit(1);
}
console.log(`::warning::${message} (observe mode: not failing)`);
