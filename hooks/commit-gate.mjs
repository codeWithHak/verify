// PreToolUse (Bash): a commit says how it was verified, and code is committed only after its checks passed on
// that exact change. It judges the copy the commit runs in, so a builder in a worktree is checked there.
import { ROOT, block, changedFiles, config, input, log, matches, mode, readState, runChecks, sh, treeHash, workDir, writeState } from "./lib.mjs";

if (mode("commitGate") === "off") process.exit(0);
const { session_id: session, tool_input: tool = {}, cwd = ROOT } = input();
const command = tool.command ?? "";
if (!/\bgit\b[^|;&]*\bcommit\b/.test(command) || /--amend\b.*--no-edit|\bgit\b[^|;&]*\bcommit-tree\b/.test(command)) process.exit(0);

const dir = workDir(command, cwd);
const state = readState(session);
const refuse = (message, event) => {
  const blocks = (state.commitBlocks ?? 0) + 1;
  writeState(session, { ...state, commitBlocks: blocks });
  // Claude must not get stuck: after two blocks the next commit goes through, and the log keeps the reason.
  if (blocks > 2) {
    writeState(session, { ...state, commitBlocks: 0 });
    log("commitGate", { ...event, letThrough: true, message });
    process.exit(0);
  }
  block("commitGate", message, event);
};

if (!/Verified:\s*\S/.test(command)) {
  refuse(
    'Add a "Verified:" trailer to the commit message that says how this change was checked, for example ' +
      '"Verified: fast checks, e2e, ran signed in" or "Verified: none (docs only)". "none" needs a reason.',
    { reason: "no trailer" },
  );
}

const staged = sh("git diff --cached --name-only", dir).out.split("\n").filter(Boolean);
const files = staged.length > 0 ? staged : changedFiles(dir);
const code = files.filter((f) => !matches(f, config.lowRisk));
const tree = treeHash(dir);
const passed = state.passed ?? {};
if (passed[dir] !== tree) {
  // Nobody ran the checks on this exact change (a builder subagent never ends a turn, so the Stop hook never ran
  // for it). Run them now rather than refuse a commit that would pass.
  const result = runChecks(dir, code);
  if (!result.ok) {
    const tail = result.out.trim().split("\n").slice(-40).join("\n");
    refuse(`The "${result.failed}" checks fail on this change in ${dir}:\n\n${tail}\n\nFix the cause, not the check, then commit.`, {
      reason: "checks fail",
      check: result.failed,
      dir,
    });
  }
  state.passed = { ...passed, [dir]: tree };
}
writeState(session, { ...state, commitBlocks: 0 });
log("commitGate", { allowed: true, files: files.length, dir });
