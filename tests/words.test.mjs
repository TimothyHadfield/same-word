import { test } from "node:test";
import assert from "node:assert/strict";
import { wordKey, needFor, wordProblem, groupWords, winningGroup, cleanWord } from "../js/words.mjs";

test("matching ignores case, spaces, punctuation and accents", () => {
  const same = [["Snowman", "snowman"], ["SNOW MAN", "snowman"], ["snow-man!", "Snowman"], ["Café", "cafe"], ["  piñata ", "PINATA"], ["rock'n'roll", "Rock n Roll"], ["Ice-cream.", "icecream"]];
  for (const [a, b] of same) assert.equal(wordKey(a), wordKey(b), `${a} = ${b}`);
});

test("simple plurals match the singular", () => {
  const same = [["cat", "cats"], ["box", "boxes"], ["city", "cities"], ["glass", "glasses"], ["church", "churches"], ["dish", "dishes"], ["Beaches", "beach"], ["dogs", "Dog"]];
  for (const [a, b] of same) assert.equal(wordKey(a), wordKey(b), `${a} = ${b}`);
});

test("nothing fuzzier: different words stay different", () => {
  const diff = [["cat", "cut"], ["snow", "snowman"], ["glass", "gas"], ["mouse", "mice"], ["bus", "bush"], ["sea", "see"], ["ice", "ices cream"]];
  for (const [a, b] of diff) assert.notEqual(wordKey(a), wordKey(b), `${a} != ${b}`);
  assert.equal(wordKey("glass"), "glass");   // a double s is not a plural
  assert.equal(wordKey("gas"), "gas");       // short words keep their s
});

test("how many must match, 2 to 8 players (Tim: 4 people, only 3)", () => {
  const want = { 2: 2, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 7 };
  for (const [n, k] of Object.entries(want)) assert.equal(needFor(+n), k, `${n} players`);
  assert.equal(needFor(4, 2), 2, "host may lower it");
  assert.equal(needFor(4, 4), 4, "host may ask for everyone");
  assert.equal(needFor(4, 9), 4, "never more than the players");
  assert.equal(needFor(4, 1), 3, "never fewer than 2 (1 = default)");
  assert.equal(needFor(8, null), 7);
});

test("no repeats in one game; empty is refused", () => {
  const used = ["beach", "winter"];
  assert.equal(wordProblem("Beaches", used), "Already said this game.");
  assert.equal(wordProblem("WINTER!", used), "Already said this game.");
  assert.equal(wordProblem("snowman", used), "");
  assert.equal(wordProblem("  ", used), "Type a word.");
  assert.equal(wordProblem("?!", used), "Type a word.");
});

test("grouping and win detection", () => {
  const g = groupWords(["Snowman", "frost", "snow man", null, "Snowmen?"]);
  assert.deepEqual(g.map((x) => x.seats), [[0, 2], [1], [4]], "mice-style irregular plurals don't fold");
  assert.equal(g[0].word, "Snowman");
  assert.equal(winningGroup(["Snowman", "frost", "snow man", "SNOWMAN"], 3).key, "snowman", "3 of 4");
  assert.equal(winningGroup(["Snowman", "frost", "snow man", "ice"], 3), null, "only 2 of 4");
  assert.equal(winningGroup(["sun", "Sun"], 2).key, "sun", "2 players: both");
  assert.equal(winningGroup(["sun", "moon"], 2), null);
  assert.equal(winningGroup(["sun", "", "sun"], 2).key, "sun", "a skipped seat doesn't count");
});

test("words are tidied for showing", () => {
  assert.equal(cleanWord("  ice    cream "), "ice cream");
  assert.equal(cleanWord("x".repeat(50)).length, 30);
});
