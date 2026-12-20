// The hooks in enforce mode, run as Claude Code runs them: a throwaway repo, JSON on stdin, the exit code back.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, it } from "node:test";
import { expect } from "./expect.mjs";

const HOOKS = join(dirname(fileURLToPath(import.meta.url)), "../hooks");
let repo;

const git = (args, cwd = repo) => execFileSync("git", args, { cwd, encoding: "utf8" });
const write = (path, text, root = repo) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
function run(hook, payload) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: repo };
  delete env.VERIFY_MODE;
  const r = spawnSync("node", [join(HOOKS, hook)], {
    input: JSON.stringify({ session_id: "t", cwd: repo, ...payload }),
    encoding: "utf8",
    env,
  });
  return { code: r.status, err: r.stderr, out: r.stdout };
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "verify-"));
  const modes = { protect: "enforce", fastChecks: "enforce", commitGate: "enforce", reviewNudge: "enforce" };
  const checks = { web: { when: ["app/"], needs: "node_modules", setup: "npm ci", run: "test ! -f FAIL" } };
  write(
    ".verify/config.json",
    JSON.stringify({ owner: "Huzair", modes, maxRounds: 3, protected: ["e2e/", ".verify/config.json"], growOnly: ["e2e/"], lowRisk: ["*.md"], checks }),
  );
  write(".gitignore", ".verify/state/\n.verify/log/\nnode_modules\n");
  write("e2e/home.spec.ts", 'test("a", () => {\n  expect(1).toBe(1);\n});\n');
  mkdirSync(join(repo, "node_modules"));
  git(["init", "-q", "-b", "main"]);
  git(["-c", "user.email=t@t", "-c", "user.name=t", "add", "."]);
  git(["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "start"]);
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

describe("protect", () => {
  const edit = (file_path, old_string, new_string) => run("protect.mjs", { tool_name: "Edit", tool_input: { file_path, old_string, new_string } });
  const bash = (command) => run("protect.mjs", { tool_name: "Bash", tool_input: { command } });

  it("lets a journey grow", () => {
    expect(edit(join(repo, "e2e/home.spec.ts"), "  expect(1).toBe(1);", "  expect(1).toBe(1);\n  expect(2).toBe(2);").code).toBe(0);
    expect(run("protect.mjs", { tool_name: "Write", tool_input: { file_path: join(repo, "e2e/new.spec.ts"), content: "x" } }).code).toBe(0);
  });
  it("refuses a changed or skipped journey", () => {
    expect(edit(join(repo, "e2e/home.spec.ts"), "  expect(1).toBe(1);", "  expect(1).toBe(2);").code).toBe(2);
    const skipped = edit(join(repo, "e2e/home.spec.ts"), 'test("a"', 'test.skip("b", () => {});\ntest("a"');
    expect(skipped.code).toBe(2);
    expect(skipped.err).toContain("skip");
  });
  it("refuses a protected file, through the edit tools and the shell", () => {
    expect(edit(join(repo, ".verify/config.json"), "enforce", "observe").code).toBe(2);
    expect(bash("sed -i s/enforce/observe/ .verify/config.json").code).toBe(2);
    expect(bash('echo "{}" > .verify/config.json').code).toBe(2);
    expect(bash("touch .verify/unlock").code).toBe(2);
  });
  it("judges an edit by the whole file, so a part of a line cannot be changed", () => {
    expect(edit(join(repo, "e2e/home.spec.ts"), "expect(1)", "expect(1)\n.not").code).toBe(2);
  });
  it("follows cd, and refuses a folder for an unlock", () => {
    expect(bash("cd e2e && sed -i s/toBe/not.toBe/ home.spec.ts").code).toBe(2);
    expect(run("protect.mjs", { cwd: join(repo, "e2e"), tool_name: "Bash", tool_input: { command: "sed -i s/a/b/ home.spec.ts" } }).code).toBe(2);
    expect(bash("cd .verify && touch unlock").code).toBe(2);
    expect(bash("mkdir .verify/unlock").code).toBe(2);
    mkdirSync(join(repo, ".verify/unlock"));
    expect(edit(join(repo, ".verify/config.json"), "enforce", "observe").code).toBe(2);
  });
  it("reads quotes, heredocs and continued lines as the shell does", () => {
    const refused = [
      "cat <<'EOF' > e2e/home.spec.ts\ntest.skip('a', () => {});\nEOF",
      "cat <<EOF | tee .verify/config.json\n{}\nEOF",
      `echo "it's"; sed -i s/toBe/not.toBe/ e2e/home.spec.ts; echo "that's it"`,
      "echo 'a'; sed -i s/toBe/not.toBe/ e2e/home.spec.ts; echo 'b'",
      "sed -i s/toBe/not.toBe/ \\\ne2e/home.spec.ts",
      "git -C e2e checkout home.spec.ts",
      "sudo sed -i s/toBe/not.toBe/ e2e/home.spec.ts",
      "FOO=1 sed -i s/a/b/ e2e/home.spec.ts",
      "time sed -i s/a/b/ e2e/home.spec.ts",
      "{ sed -i s/a/b/ e2e/home.spec.ts; }",
      "if true; then sed -i s/a/b/ e2e/home.spec.ts; fi",
      "for f in x; do sed -i s/a/b/ e2e/home.spec.ts; done",
      "! sed -i s/a/b/ e2e/home.spec.ts",
      "echo x | xargs sed -i s/a/b/ e2e/home.spec.ts",
      "command tee e2e/home.spec.ts < /dev/null",
      "cat <<EOF-X\nhi\nEOF-X\nsed -i s/a/b/ e2e/home.spec.ts",
      'bash -c "sed -i s/a/b/ e2e/home.spec.ts"',
      "( cd e2e && sed -i s/a/b/ home.spec.ts )",
      "echo $(sed -i s/a/b/ e2e/home.spec.ts)",
      "echo x >| e2e/home.spec.ts",
      "sed --in-place s/a/b/ e2e/home.spec.ts",
      "mv .verify/config.json /tmp/x.json",
    ];
    for (const command of refused) expect([command, bash(command).code]).toEqual([command, 2]);
  });
  it("refuses Python and Jest forms of a skip or a fixed wait", () => {
    for (const line of ["page.wait_for_timeout(500)", "time.sleep(2)", "pytestmark = pytest.mark.skip", "pytest.xfail('x')", "test.skip.each([1])('a', () => {})"]) {
      const r = run("protect.mjs", { tool_name: "Write", tool_input: { file_path: join(repo, "e2e/new_test.py"), content: line } });
      expect([line, r.code]).toEqual([line, 2]);
    }
  });
  it("lets the shell add a new fixture and save prose that names a protected file", () => {
    expect(bash("cp /tmp/logo.png e2e/fixtures/logo.png").code).toBe(0);
    mkdirSync(join(repo, "e2e/fixtures"));
    expect(bash("mkdir -p e2e/fixtures && cp /tmp/logo.png e2e/fixtures/logo.png").code).toBe(0);
    expect(bash("cat > notes.md <<'EOF'\n| 2 | sed -i on e2e/home.spec.ts > e2e/home.spec.ts |\nEOF").code).toBe(0);
  });
  it("lets the shell read a protected file", () => {
    expect(bash("cat e2e/home.spec.ts > /tmp/copy.ts 2>&1 && grep -n expect e2e/home.spec.ts").code).toBe(0);
  });
  it("lets Huzair's unlock through", () => {
    write(".verify/unlock", "");
    expect(edit(join(repo, ".verify/config.json"), "enforce", "observe").code).toBe(0);
  });
});

describe("commit-gate", () => {
  const commit = (command) => run("commit-gate.mjs", { tool_name: "Bash", tool_input: { command } });

  it("needs a Verified line", () => {
    expect(commit('git commit -m "x"').err).toContain("Verified:");
  });
  it("runs the checks in the worktree the commit runs in", () => {
    const wt = join(repo, "..", `${repo.split("/").pop()}-wt`);
    git(["worktree", "add", "-q", wt]);
    try {
      mkdirSync(join(wt, "node_modules"));
      write("app/page.ts", "x"); // the main folder passes first; that pass must not count for the worktree
      expect(run("fast-checks.mjs", {}).code).toBe(0);
      write("app/page.ts", "x", wt);
      write("FAIL", "", wt);
      const failed = commit(`cd ${wt} && git commit -am "x" -m "Verified: tests"`);
      expect(failed.code).toBe(2);
      expect(failed.err).toContain(wt);
      rmSync(join(wt, "FAIL"));
      expect(commit(`git -C ${wt} commit -am "x" -m "Verified: tests"`).code).toBe(0);
    } finally {
      rmSync(wt, { recursive: true, force: true });
    }
  });
  it("lets the third try through after two refusals, then refuses again", () => {
    write("app/page.ts", "x");
    write("FAIL", "");
    const tries = [1, 2, 3, 4].map(() => commit('git commit -am "x" -m "Verified: tests"').code);
    expect(tries).toEqual([2, 2, 0, 2]);
  });
  it("says to run npm ci in a copy with no node_modules", () => {
    rmSync(join(repo, "node_modules"), { recursive: true });
    write("app/page.ts", "x");
    expect(commit('git commit -am "x" -m "Verified: tests"').err).toContain("npm ci");
  });
});

describe("fast-checks", () => {
  it("hands a failure back, and passes once fixed", () => {
    write("app/page.ts", "x");
    write("FAIL", "");
    expect(run("fast-checks.mjs", {}).code).toBe(2);
    rmSync(join(repo, "FAIL"));
    expect(run("fast-checks.mjs", {}).code).toBe(0);
  });
  it("stops blocking after three failed rounds and says to bring Huzair in", () => {
    write("app/page.ts", "x");
    write("FAIL", "");
    const codes = [1, 2, 3].map(() => run("fast-checks.mjs", {}).code);
    expect(codes).toEqual([2, 2, 2]);
    const fourth = run("fast-checks.mjs", {});
    expect(fourth.code).toBe(0);
    expect(fourth.out).toContain("Tell Huzair");
  });
  it("asks for setup once, not every turn", () => {
    rmSync(join(repo, "node_modules"), { recursive: true });
    write("app/page.ts", "x");
    expect(run("fast-checks.mjs", {}).err).toContain("npm ci");
    expect(run("fast-checks.mjs", { stop_hook_active: true }).code).toBe(0);
  });
});

describe("review-nudge", () => {
  const after = (subagent_type, text) =>
    run("review-nudge.mjs", { tool_name: "Agent", tool_input: { subagent_type }, tool_response: { content: [{ type: "text", text }] } });

  it("tells the orchestrator to start the reviewer a builder could not", () => {
    const out = after("general-purpose", "Built it.\nREVIEW NEEDED: ../wt-plans origin/main\n").out;
    expect(JSON.parse(out).hookSpecificOutput.additionalContext).toContain("verify-loop:verify-reviewer agent on ../wt-plans: base ref origin/main");
  });
  it("stays quiet otherwise", () => {
    expect(after("general-purpose", "Built it.").out).toBe("");
    expect(after("verify-reviewer", "REVIEW NEEDED: x y").out).toBe("");
  });
});

describe("setup", () => {
  it("does nothing in a repo with no .verify/config.json", () => {
    rmSync(join(repo, ".verify/config.json"));
    expect(run("protect.mjs", { tool_name: "Bash", tool_input: { command: "touch .verify/unlock" } }).code).toBe(0);
  });
  it("steps aside only for a repo whose settings wire its own hooks", () => {
    write(".verify/hooks/lib.mjs", "");
    expect(run("protect.mjs", { tool_name: "Bash", tool_input: { command: "touch .verify/unlock" } }).code).toBe(2);
    write(".claude/settings.json", '{"hooks":{"Stop":[{"hooks":[{"command":"node .verify/hooks/fast-checks.mjs"}]}]}}');
    expect(run("protect.mjs", { tool_name: "Bash", tool_input: { command: "touch .verify/unlock" } }).code).toBe(0);
  });
  it("finds a config in the project folder below the git top", () => {
    write("app/.verify/config.json", JSON.stringify({ modes: { protect: "enforce" }, protected: [".verify/config.json"] }));
    const env = { ...process.env, CLAUDE_PROJECT_DIR: join(repo, "app") };
    delete env.VERIFY_MODE;
    const payload = { tool_name: "Write", cwd: join(repo, "app"), tool_input: { file_path: join(repo, "app/.verify/config.json"), content: "{}" } };
    const r = spawnSync("node", [join(HOOKS, "protect.mjs")], { input: JSON.stringify(payload), encoding: "utf8", env });
    expect(r.status).toBe(2);
  });
});
