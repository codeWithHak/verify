// PostToolUse (Agent): a builder subagent cannot start another agent, so it cannot run the fresh-context
// reviewer itself. It ends its report with "REVIEW NEEDED: <folder> <base>" (ship-goal skill, stage 5), and this
// hands that line to the agent that started it, which can.
import { input, log, mode } from "./lib.mjs";

if (mode("reviewNudge") === "off") process.exit(0);
const { tool_input: tool = {}, tool_response: response } = input();
if (/(^|:)verify-reviewer$/.test(tool.subagent_type ?? "")) process.exit(0);

const text = typeof response === "string" ? response : JSON.stringify(response ?? "");
const asks = [...text.replaceAll("\\n", "\n").matchAll(/REVIEW NEEDED:\s*([^\s"\\]+)\s+([^\s"\\]+)/g)].map((m) => ({ dir: m[1], base: m[2] }));
if (asks.length === 0) process.exit(0);

log("reviewNudge", { asks });
const lines = asks.map((a) => `- Start the verify-loop:verify-reviewer agent on ${a.dir}: base ref ${a.base}, plus the goal's done contract path. Nothing else.`);
process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PostToolUse",
      additionalContext:
        "A builder finished without a fresh-context review (it cannot start agents). Before you merge or report its work:\n" +
        `${lines.join("\n")}\n` +
        "Have the reviewer save its report under .verify/reviews/ in that folder. Send every Important finding back to a builder, then review only the new diff.",
    },
  }),
);
