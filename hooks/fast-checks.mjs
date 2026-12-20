// Stop: before Claude ends a turn, run the fast checks for what changed. A failure goes back to Claude.
import { OWNER, ROOT, block, changedFiles, config, input, log, mode, readState, runChecks, top, treeHash, writeState } from "./lib.mjs";

if (mode("fastChecks") === "off") process.exit(0);
const { session_id: session, cwd = ROOT, stop_hook_active: again } = input();
const dir = top(cwd) ?? ROOT;
const files = changedFiles(dir);
if (files.length === 0) process.exit(0);

const state = readState(session);
const tree = treeHash(dir);
const passed = state.passed ?? {};
if (passed[dir] === tree) process.exit(0); // nothing changed since the last pass

const result = runChecks(dir, files);
if (result.due.length === 0) process.exit(0);
if (result.ok) {
  writeState(session, { ...state, rounds: {}, passed: { ...passed, [dir]: tree } });
  log("fastChecks", { passed: result.due.map(([n]) => n), tree, dir });
  process.exit(0);
}

const name = result.failed;
// A missing setup step is not a failed round, and asking twice in a row helps nobody.
if (result.setup) {
  if (again) process.exit(0);
  block("fastChecks", result.out, { check: name, setup: true });
}
const rounds = { ...state.rounds, [name]: (state.rounds?.[name] ?? 0) + 1 };
writeState(session, { ...state, rounds });
const tail = result.out.trim().split("\n").slice(-40).join("\n");
if (rounds[name] > (config.maxRounds ?? 3)) {
  // The loop must converge: after the cap, stop blocking and bring the owner in.
  log("fastChecks", { check: name, rounds: rounds[name], escalate: true });
  process.stdout.write(
    JSON.stringify({ systemMessage: `"${name}" checks still fail after ${(config.maxRounds ?? 3)} rounds. Stop fixing. Tell ${OWNER} what fails and what you tried.` }),
  );
  process.exit(0);
}
const run = config.checks[name].run;
block("fastChecks", `The "${name}" checks fail (round ${rounds[name]} of ${(config.maxRounds ?? 3)}): ${run}\n\n${tail}\n\nFix the cause, not the check.`, {
  check: name,
  rounds: rounds[name],
});
