// Shared helpers for the verify plugin hooks. The plugin's hooks act only in a repo that has `.verify/config.json`
// (written by the verify-setup skill), and step aside for a repo that still carries its own `.verify/hooks/`.
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { parseShell } from "./shell.mjs";

/** The hook's input: the JSON that Claude Code sends on stdin. Read once. */
let payload;
export function input() {
  if (payload) return payload;
  try {
    payload = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    payload = {};
  }
  return payload;
}

export function sh(cmd, cwd) {
  try {
    return { ok: true, out: execSync(cmd, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1e8 }) };
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

const START = process.env.CLAUDE_PROJECT_DIR || input().cwd || process.cwd();
/** The top folder of the copy of the repo that holds `dir`, or null when `dir` is in no repo. */
export const top = (dir) => (existsSync(dir) ? sh("git rev-parse --show-toplevel", dir).out.trim() || null : null);

/** The folder that holds `.verify/config.json`: the project folder or the nearest one above it in the repo. */
function findRoot() {
  const stop = top(START) ?? START;
  for (let dir = resolve(START); ; dir = dirname(dir)) {
    if (existsSync(join(dir, ".verify/config.json"))) return dir;
    if (dir === stop || dirname(dir) === dir) return stop;
  }
}
export const ROOT = findRoot();
const configPath = join(ROOT, ".verify/config.json");
/** The repo wires its own `.verify/hooks/` in `.claude/settings.json` (an older, repo-local loop): it keeps them. */
function ownHooks() {
  try {
    return readFileSync(join(ROOT, ".claude/settings.json"), "utf8").includes(".verify/hooks/");
  } catch {
    return false;
  }
}
/** No config: this repo has not run verify-setup. Either way, do nothing. */
if (!existsSync(configPath) || ownHooks()) process.exit(0);
export const config = JSON.parse(readFileSync(configPath, "utf8"));
export const OWNER = config.owner || "the repo owner";

/** off, observe or enforce. VERIFY_MODE overrides the file for one session. */
export const mode = (name) => process.env.VERIFY_MODE || config.modes?.[name] || "off";

/** True when `path` (relative to the repo) matches a pattern: "dir/" is a prefix, "*.ext" a suffix, else exact. */
export const matches = (path, patterns = []) =>
  patterns.some((p) => (p.endsWith("/") ? path.startsWith(p) : p.startsWith("*") ? path.endsWith(p.slice(1)) : path === p));

/** A path relative to the copy of the repo that holds it (the main folder or a worktree). */
export function rel(path, cwd = ROOT) {
  const abs = resolve(cwd, path);
  let near = dirname(abs);
  while (!existsSync(near) && dirname(near) !== near) near = dirname(near);
  // A config below the git top (a monorepo package) makes paths relative to that package, in a worktree too.
  const offset = relative(top(ROOT) ?? ROOT, ROOT);
  return relative(join(top(near) ?? ROOT, offset), abs).replaceAll("\\", "/");
}

/** A shell command split into its commands, each with its words and the folder it runs in (`cd` carries over). */
export function runDirs(command = "", cwd = ROOT) {
  const at = (from, p) => resolve(from, p.replace(/^~(?=\/|$)/, process.env.HOME ?? "~"));
  let dir = cwd;
  return parseShell(command).map((words) => {
    if (words[0] === "cd" && words[1]) dir = at(dir, words[1]);
    const c = words[0] === "git" ? words.indexOf("-C") : -1;
    return { dir: c > 0 && words[c + 1] ? at(dir, words[c + 1]) : dir, words };
  });
}

/** The folder a git commit runs in: builders commit in worktrees (`cd ../wt && git commit`, `git -C ../wt`). */
export function workDir(command = "", cwd = ROOT) {
  const parts = runDirs(command, cwd);
  const commit = parts.find((p) => p.words[0] === "git" && p.words.includes("commit")) ?? parts.at(-1);
  return top(commit ? commit.dir : cwd) ?? ROOT;
}

/** Files that differ from HEAD, tracked or new. */
export function changedFiles(dir = ROOT) {
  return sh("git status --porcelain --untracked-files=all", dir)
    .out.split("\n")
    .filter(Boolean)
    .map((l) => l.slice(3).split(" -> ").pop());
}

/** One hash for the working tree as it differs from HEAD. A passed check is only good for this hash. */
export function treeHash(dir = ROOT) {
  const h = createHash("sha256").update(dir).update(sh("git diff HEAD", dir).out);
  for (const f of sh("git ls-files --others --exclude-standard", dir).out.split("\n").filter(Boolean)) {
    h.update(f);
    if (existsSync(join(dir, f))) h.update(readFileSync(join(dir, f)));
  }
  return h.digest("hex").slice(0, 16);
}

/**
 * Run the fast checks that `files` make due, in `dir`. Returns { ok, failed, out, due, setup }.
 * A check whose `needs` path is missing (a fresh worktree with no node_modules) fails at once with its `setup` step.
 */
export function runChecks(dir, files) {
  const due = Object.entries(config.checks ?? {}).filter(([, c]) => files.some((f) => matches(f, c.when)));
  for (const [name, check] of due) {
    const where = check.cwd ? join(dir, check.cwd) : dir;
    if (check.needs && !existsSync(join(where, check.needs))) {
      return { ok: false, failed: name, due, setup: true, out: `${check.needs} is missing in ${where}. Run \`${check.setup}\` there first.` };
    }
    const result = sh(check.run, where);
    if (!result.ok) return { ok: false, failed: name, due, out: result.out };
  }
  return { ok: true, due };
}

const stateFile = (session) => join(ROOT, ".verify/state", `${String(session || "none").replace(/[^\w-]/g, "")}.json`);

export function readState(session) {
  try {
    return JSON.parse(readFileSync(stateFile(session), "utf8"));
  } catch {
    return {};
  }
}

export function writeState(session, state) {
  mkdirSync(join(ROOT, ".verify/state"), { recursive: true });
  writeFileSync(stateFile(session), JSON.stringify(state, null, 2));
}

/** One line per event, so observe mode can be reviewed: .verify/log/hooks.jsonl. */
export function log(hook, event) {
  mkdirSync(join(ROOT, ".verify/log"), { recursive: true });
  appendFileSync(join(ROOT, ".verify/log/hooks.jsonl"), `${JSON.stringify({ at: new Date().toISOString(), hook, mode: mode(hook), ...event })}\n`);
}

/** Exit 2 hands `message` back to Claude and blocks the step. Only in enforce mode. */
export function block(hook, message, event = {}) {
  log(hook, { ...event, blocked: mode(hook) === "enforce", message });
  if (mode(hook) !== "enforce") process.exit(0);
  process.stderr.write(`${message}\n`);
  process.exit(2);
}
