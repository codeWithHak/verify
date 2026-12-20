// How the hooks read a shell command: which folder it runs in and where it writes.
import { it } from "node:test";
import { expect } from "./expect.mjs";
import { parseShell, writeTargets } from "../hooks/shell.mjs";


it("treats 2>&1 as no file, and 2> file as a write", () => {
  expect(writeTargets(parseShell("npm test 2>&1")[0])).toEqual([]);
  expect(writeTargets(parseShell("npm test 2> out.log")[0]).map((t) => t.path)).toEqual(["out.log"]);
});
it("skips a heredoc body but keeps its opening line", () => {
  const cmds = parseShell("cat > notes.md <<'EOF'\nrm -rf e2e/\nEOF\necho done");
  expect(cmds).toEqual([
    ["cat", ">", "notes.md"],
    ["echo", "done"],
  ]);
});
