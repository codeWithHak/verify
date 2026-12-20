// templates/check-evidence.mjs (copied to .verify/ by verify-setup) in enforce: a change above low risk needs an evidence report and a saved review.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, it } from "node:test";
import { expect } from "./expect.mjs";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "../templates/check-evidence.mjs");
let repo;
const git = (...args) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...args], { cwd: repo, encoding: "utf8" });
const write = (path, text = "x") => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};
const check = () => {
  const env = { ...process.env };
  delete env.VERIFY_MODE;
  git("add", ".");
  git("commit", "-qm", "change");
  return spawnSync("node", [join(repo, "check-evidence.mjs"), "main"], { cwd: repo, encoding: "utf8", env });
};

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "evidence-"));
  cpSync(SCRIPT, join(repo, "check-evidence.mjs"));
  write(".verify/config.json", JSON.stringify({ modes: { evidence: "enforce" }, lowRisk: ["docs/", "*.md"], protected: ["REVIEW.md"] }));
  git("init", "-q", "-b", "main");
  git("add", ".");
  git("commit", "-qm", "start");
  git("checkout", "-qb", "change");
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

it("passes a low-risk change with nothing", () => {
  write("docs/a.md");
  expect(check().status).toBe(0);
});
it("fails a code change with no review, naming what is missing", () => {
  write("lib/a.ts");
  write(".verify/evidence/2026-12-20-a.md");
  const r = check();
  expect(r.status).toBe(1);
  expect(r.stderr).toContain(".verify/reviews/");
  expect(r.stderr).not.toContain("no report in .verify/evidence/");
});
it("passes a code change with evidence and a review", () => {
  write("lib/a.ts");
  write(".verify/evidence/2026-12-20-a.md");
  write(".verify/reviews/2026-12-20-a.md");
  expect(check().status).toBe(0);
});
it("does not count a README in .verify/reviews/ as a review", () => {
  write("lib/a.ts");
  write(".verify/evidence/2026-12-20-a.md");
  write(".verify/reviews/README.md");
  expect(check().status).toBe(1);
});
it("treats a protected *.md file as above low risk", () => {
  write("REVIEW.md");
  expect(check().status).toBe(1);
});
