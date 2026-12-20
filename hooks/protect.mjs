// PreToolUse (Edit, Write, MultiEdit, Bash): a change may not edit the checks that judge it.
// Paths under `growOnly` (the journeys) may be added to, never changed: a new journey or fixture is fine, a weakened
// one is not. The owner unlocks a deliberate change in their own terminal: `touch .verify/unlock`.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { OWNER, ROOT, block, config, input, matches, mode, rel, runDirs } from "./lib.mjs";
import { writeTargets } from "./shell.mjs";

if (mode("protect") === "off") process.exit(0);
const { tool_name: toolName = "", tool_input: tool = {}, cwd = ROOT } = input();
const unlockPath = join(ROOT, ".verify/unlock");
const unlocked = existsSync(unlockPath) && statSync(unlockPath).isFile();
// A journey line that switches a check off or waits a fixed time. `weakens` in config.json replaces the default.
const WEAKENS = new RegExp(config.weakens ?? String.raw`\.(skip|only|fixme|todo)\(|\btest\.fail\(|waitForTimeout\(|wait_for_timeout\(|time\.sleep\(|pytest\.mark\.(skip|xfail)\b|pytest\.(skip|xfail)\(|\.skip\.each\(|\bxit\(|\bxdescribe\(`);
const why = `If the check itself is wrong, stop and tell ${OWNER} what is wrong and why. They unlock with \`touch .verify/unlock\` in their own terminal.`;
const isProtected = (path) => matches(path, config.protected) || config.protected.some((p) => p.endsWith("/") && `${path}/` === p);

/** The lines `after` adds to `before` (whole files), or null when a line of `before` was changed or removed. */
function added(before, after) {
  const old = before.split("\n");
  const out = [];
  let i = 0;
  for (const line of after.split("\n")) {
    if (i < old.length && line === old[i]) i++;
    else out.push(line);
  }
  return i === old.length ? out : null;
}

function checkFile(abs, before, after) {
  const path = rel(abs, cwd);
  if (!isProtected(path) || unlocked) return;
  if (matches(path, config.growOnly)) {
    const grown = before === null ? after.split("\n") : added(before, after);
    if (grown && !grown.some((l) => WEAKENS.test(l))) return;
    const what = grown ? "adds a skip, only, fixme or fixed wait" : "changes or removes existing lines";
    block("protect", `${path} is a journey: it may grow, not change. This edit ${what}. Add a new journey or fixture instead. ${why}`, {
      path,
      growOnly: true,
    });
  }
  block("protect", `${path} is a protected check (see .verify/config.json). Do not change it to get green. ${why}`, { path });
}

if (toolName === "Bash") {
  for (const { dir, words } of runDirs(tool.command ?? "", cwd)) {
    for (const t of writeTargets(words)) {
      const abs = resolve(dir, t.path);
      const path = rel(abs, dir);
      if (path === ".verify/unlock") block("protect", `Only ${OWNER} unlocks the protected checks, in their own terminal. Stop and ask.`, { path });
      if (unlocked || !isProtected(path)) continue;
      if (t.mkdir && existsSync(abs) && statSync(abs).isDirectory()) continue; // mkdir -p on a folder that is there
      if (matches(path, config.growOnly) && !existsSync(abs)) continue; // a new journey or fixture, e.g. a picture
      block("protect", `This command writes to ${path}, a protected check (see .verify/config.json). ${why}`, { path, bash: true });
    }
  }
  process.exit(0);
}

const abs = tool.file_path ? resolve(cwd, tool.file_path) : "";
if (!abs) process.exit(0);
const current = existsSync(abs) ? readFileSync(abs, "utf8") : null;
if (toolName === "Write") checkFile(abs, current, tool.content ?? "");
else {
  // Edit replaces text inside a line, so judge the whole file after the edit, not the two snippets.
  let after = current ?? "";
  for (const e of tool.edits ?? [tool]) {
    const from = e.old_string ?? "";
    after = e.replace_all ? after.split(from).join(e.new_string ?? "") : after.replace(from, () => e.new_string ?? "");
  }
  checkFile(abs, current, after);
}
