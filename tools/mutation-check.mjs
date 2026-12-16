// Breaks the rules one at a time (in a temp copy) and checks the tests catch every break.
// node tools/mutation-check.mjs
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const M = [
  ["js/words.mjs", '.toLowerCase()', '', "case not ignored"],
  ["js/words.mjs", '.replace(/[^a-z0-9]/g, "")', '.replace(/[^a-z0-9 ]/g, "")', "spaces not ignored"],
  ["js/words.mjs", '.normalize("NFD")', '', "accents not ignored (NFD splits é into e + a mark the a-z filter drops)"],
  ["js/words.mjs", 'k = k.slice(0, -1);', '', "plural s not folded"],
  ["js/words.mjs", 'k = k.slice(0, -3) + "y";', '', "plural ies not folded"],
  ["js/words.mjs", '/(ss|sh|ch|x|z)es$/', '/(sh|ch|x|z)es$/', "glasses not folded"],
  ["js/words.mjs", '!k.endsWith("ss")', 'true', "double s treated as plural"],
  ["js/words.mjs", 'k.length > 3 && k.endsWith("s")', 'k.length > 1 && k.endsWith("s")', "short words lose their s"],
  ["js/words.mjs", 'return Math.max(2, n - 1);', 'return n;', "default need = everyone"],
  ["js/words.mjs", 'return Math.max(2, n - 1);', 'return Math.max(2, Math.ceil(n / 2));', "default need = half"],
  ["js/words.mjs", 'return Math.min(n, c);', 'return c;', "host's choice not capped"],
  ["js/words.mjs", 'if ((used || []).includes(k)) return "Already said this game.";', '', "repeats allowed"],
  ["js/words.mjs", 'g.seats.length >= need', 'g.seats.length > need', "win needs one more"],
  ["js/words.mjs", 'g.seats.length >= need', 'g.seats.length >= 2', "win ignores need"],
  ["js/game.mjs", 'if (!s.used.includes(g.key)) s.used.push(g.key);', '', "used words not remembered"],
  ["js/game.mjs", 's.best = s.best == null ? s.round : Math.min(s.best, s.round);', 's.best = s.round;', "best not kept"],
  ["js/game.mjs", 'locked: s.people.map((i) => s.words[i] != null)', 'locked: s.words', "words leak to the public view"],
  ["js/game.mjs", 'return s.people.filter((i) => s.words[i] == null);', 'return s.people;', "a locked word can change"],
  ["js/game.mjs", "seats[i].kind !== \"computer\" && ", "", "computer seats play"],
  ["js/table.mjs", "counting ? Math.max(1, p.trail.length) : p.round", "p.round", "top bar spoils the result during the 3-2-1"],
  ["js/table.mjs", "top >= 2 && top === need - 1", "top === need - 1", "no match at all called a near miss"],
  ["js/table.mjs", "prev != null && rounds < prev", "prev == null || rounds < prev", "first win called a new best"],
  ["js/table.mjs", "prev != null && rounds < prev", "prev != null && rounds <= prev", "a tie called a new best"],
  ["js/table.mjs", 'if (!p.won || !p.trail.length) return "";', "", "share before a win"],
  ["js/table.mjs", "Math.min(420,", "Math.min(70,", "reveal too fast to feel"],];
let caught = 0;
for (const [file, from, to, what] of M) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sw-mut-"));
  for (const d of ["js", "tests"]) fs.cpSync(path.join(root, d), path.join(tmp, d), { recursive: true });
  fs.writeFileSync(path.join(tmp, "package.json"), '{"type":"module"}');
  const f = path.join(tmp, file), src = fs.readFileSync(f, "utf8");
  if (!src.includes(from)) { console.log("MISSING  " + what); fs.rmSync(tmp, { recursive: true, force: true }); continue; }
  fs.writeFileSync(f, src.replace(from, to));
  const r = spawnSync(process.execPath, ["--test", "tests/words.test.mjs", "tests/game.test.mjs", "tests/table.test.mjs"], { cwd: tmp, encoding: "utf8" });
  const ok = r.status !== 0; if (ok) caught++;
  console.log((ok ? "caught   " : "MISSED   ") + what);
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`${caught} of ${M.length} breaks caught`); process.exitCode = caught === M.length ? 0 : 1;
