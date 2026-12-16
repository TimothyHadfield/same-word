import { test } from "node:test";
import assert from "node:assert/strict";
import { game } from "../js/game.mjs";
import { shownRound, closeness, beatsBest, shareText, revealStep } from "../js/table.mjs";

const play = (s, words) => { words.forEach((w, i) => game.apply(s, i, { t: "word", w })); return s; };
const names = ["Ana", "Ben", "Cy", "Di"].map((name) => ({ kind: "human", name }));

test("the top bar doesn't give the result away during the 3-2-1", () => {
  const s = game.setup(4, {}, Math.random, names);
  play(s, ["beach", "winter", "snow", "sand"]);            // no match: the game moves on to round 2
  let p = game.publicView(s);
  assert.equal(shownRound(p, 3), 1, "counting: still round 1");
  assert.equal(shownRound(p, 0), 2, "after the count: round 2");
  play(s, ["snowman", "snow man", "sandcastle", "Snowmen!"]); // 2 of 4 snowman, not enough
  play(s, ["frosty", "Frosty", "FROSTY", "ice"]);           // a win in round 3: the round stays 3
  p = game.publicView(s);
  assert.equal(shownRound(p, 2), 3, "counting the winning round shows that round");
  assert.equal(shownRound(p, 0), 3);
});

test("closeness: how many said the same word, and a near miss is one short", () => {
  assert.deepEqual(closeness(["a", "b", "c", "d"], 3), { top: 1, need: 3, near: false });
  assert.deepEqual(closeness(["snow", "Snow", "c", "d"], 3), { top: 2, need: 3, near: true });
  assert.deepEqual(closeness(["x", "x", "x", "d"], 3), { top: 3, need: 3, near: false }, "a win isn't a near miss");
  assert.deepEqual(closeness(["a", "b"], 2), { top: 1, need: 2, near: false }, "nobody matched isn't a near miss");
  assert.deepEqual(closeness(["a", "a", "b", "b", "c", "c", "d", "e"], 4), { top: 2, need: 4, near: false });
  assert.equal(closeness(["a", "", "a"], 3).top, 2, "a seat that sat out doesn't count");
});

test("a new best is fewer rounds than the group's old best (the first win isn't one)", () => {
  assert.equal(beatsBest(null, 4), false);
  assert.equal(beatsBest(5, 4), true);
  assert.equal(beatsBest(4, 4), false);
  assert.equal(beatsBest(3, 4), false);
});

test("the share text lists every round and the matching word", () => {
  const s = game.setup(4, {}, Math.random, names);
  play(s, ["beach", "winter", "snow", "sand"]);
  play(s, ["Snowman", "snow man", "sandcastle", "SNOWMAN!"]);
  const t = shareText(game.publicView(s), "https://example.org/");
  const lines = t.split("\n");
  assert.equal(lines[0], "Same Word: 3 of 4 matched in 2 rounds");
  assert.equal(lines[1], "1. beach · winter · snow · sand");
  assert.equal(lines[2], "2. Snowman ×3 · sandcastle");
  assert.equal(lines.at(-1), "https://example.org/");
  assert.equal(shareText({ ...game.publicView(s), trail: s.trail.slice(0, 1), won: false }, ""), "", "nothing to share before a win");
});

test("the reveal flips one card at a time, faster with many cards, at most ~2 s in all", () => {
  assert.equal(revealStep(1), 0);
  assert.equal(revealStep(2), 420);
  assert.equal(revealStep(4), 420);
  assert.ok(revealStep(8) * 7 <= 2100 && revealStep(8) >= 250, "8 cards: " + revealStep(8));
});
