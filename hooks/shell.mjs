// A small reader for the shell commands Claude runs, so a hook can tell where a command writes.
// It follows quotes, escapes, `\`-continued lines and heredocs the way bash does for these purposes; it is not
// a full shell parser. Each command comes back as its words, with a write redirect as the word ">".

/** Split `src` into commands (at ;, &&, ||, |, & and newlines), each a list of words. */
export function parseShell(src = "") {
  src = src.replace(/\\\n/g, "");
  const cmds = [[]];
  let word = null;
  let heredocs = [];
  const push = () => {
    if (word !== null) cmds.at(-1).push(word);
    word = null;
  };
  const cut = () => {
    push();
    if (cmds.at(-1).length) cmds.push([]);
  };
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === "'") {
      const end = src.indexOf("'", i + 1) < 0 ? src.length : src.indexOf("'", i + 1);
      word = (word ?? "") + src.slice(i + 1, end);
      i = end + 1;
    } else if (c === '"') {
      let j = i + 1;
      let s = "";
      while (j < src.length && src[j] !== '"') {
        if (src[j] === "\\" && j + 1 < src.length) j++;
        s += src[j++];
      }
      word = (word ?? "") + s;
      i = j + 1;
    } else if (c === "\\" && i + 1 < src.length) {
      word = (word ?? "") + src[i + 1];
      i += 2;
    } else if (c === "\n") {
      cut();
      i++;
      // A heredoc's body is text for the command, not commands: skip to its closing line.
      for (const tag of heredocs) {
        while (i < src.length) {
          const nl = src.indexOf("\n", i) < 0 ? src.length : src.indexOf("\n", i);
          const line = src.slice(i, nl);
          i = nl + 1;
          if (line.trim() === tag) break;
        }
      }
      heredocs = [];
    } else if (src.startsWith("<<", i) && !src.startsWith("<<<", i)) {
      push();
      const m = /^<<-?\s*(["']?)([^\s"'<>;&|()]+)\1/.exec(src.slice(i));
      if (m) heredocs.push(m[2]);
      i += m ? m[0].length : 2;
    } else if (c === ">" || (c === "&" && src[i + 1] === ">")) {
      if (word !== null && /^\d+$/.test(word)) word = null; // 2> is still a write
      push();
      i += c === "&" ? 2 : 1;
      if (src[i] === ">" || src[i] === "|") i++;
      if (src[i] === "&" && /[\d-]/.test(src[i + 1] ?? "")) {
        i++; // >&2 joins two outputs, it writes no file
        while (/[\d-]/.test(src[i] ?? "")) i++;
      } else cmds.at(-1).push(">");
    } else if (c === "<") {
      push();
      i++;
    } else if (c === "$" && src[i + 1] === "(") {
      cut();
      i += 2;
    } else if (";&|(){}`".includes(c)) {
      cut();
      i += src[i + 1] === c && ";&|".includes(c) ? 2 : 1;
    } else if (c === " " || c === "\t") {
      push();
      i++;
    } else {
      word = (word ?? "") + c;
      i++;
    }
  }
  push();
  return cmds.filter((c) => c.length);
}

const WRITERS = new Set(["touch", "rm", "rmdir", "mkdir", "truncate", "chmod", "tee", "sed", "perl", "cp", "mv", "install", "ln", "rsync", "git"]);
const SHELLS = new Set(["bash", "sh", "zsh", "dash"]);

/**
 * The paths one command writes to. The writer may come after wrappers (`sudo`, `VAR=1`, `time`, `xargs`, `then`),
 * so every word that names a writer is read, not only the first. `bash -c "..."` is read as its own commands.
 */
export function writeTargets(words) {
  const out = [];
  const add = (path, mkdir = false) => path && out.push({ path, mkdir });
  const args = [];
  for (let k = 0; k < words.length; k++) {
    if (words[k] === ">") add(words[++k]);
    else args.push(words[k]);
  }
  for (let k = 0; k < args.length; k++) {
    const name = args[k].split("/").pop();
    if (SHELLS.has(name) && args[k + 1] === "-c" && args[k + 2]) {
      for (const cmd of parseShell(args[k + 2])) out.push(...writeTargets(cmd));
      continue;
    }
    if (!WRITERS.has(name)) continue;
    let rest = args.slice(k + 1);
    if (name === "git") {
      while (rest[0]?.startsWith("-")) rest = rest.slice(rest[0] === "-C" ? 2 : 1);
      if (["checkout", "restore", "rm", "mv"].includes(rest[0]))
        rest
          .slice(1)
          .filter((w) => !w.startsWith("-"))
          .forEach((w) => add(w));
      continue;
    }
    const plain = rest.filter((w) => !w.startsWith("-"));
    if (["sed", "perl"].includes(name) && !rest.some((w) => /^-\w*i|^--in-place/.test(w))) continue;
    if (["cp", "install", "ln", "rsync"].includes(name)) add(plain.at(-1));
    else if (name === "mv") plain.forEach((w) => add(w)); // moving a file away removes it
    else plain.forEach((w) => add(w, name === "mkdir"));
  }
  return out;
}
