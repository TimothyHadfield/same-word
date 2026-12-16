import { test } from "node:test";
import assert from "node:assert/strict";
import { game } from "../js/game.mjs";

const rt = (s) => JSON.parse(JSON.stringify(s));
const seats = (names) => names.map((name) => ({ kind: "human", name }));
const say = (s, seat, w) => game.apply(rt(s), seat, { t: "word", w });

test("a 4-player game: 3 of 4 matching wins, words stay secret until all are in", () => {
  let s = game.setup(4, {}, Math.random, seats(["Ana", "Ben", "Cy", "Di"]));
  assert.equal(s.need, 3);
  s = say(s, 0, "beach"); s = say(s, 1, "winter");
  const pub = JSON.stringify(game.publicView(s));
  assert.ok(!pub.includes("beach") && !pub.includes("winter"), "no word in the public view before the reveal");
  assert.deepEqual(game.privateView(s, 0), { word: "beach" });
  assert.deepEqual(game.privateView(s, 1), { word: "winter" });
  assert.ok(!JSON.stringify(game.privateView(s, 2)).includes("beach"));
  assert.deepEqual(game.toAct(s), [2, 3]);
  assert.throws(() => say(s, 0, "sand"), /Not your turn/, "a locked word can't change");
  s = say(s, 2, "snow"); s = say(s, 3, "sand");
  assert.equal(s.trail.length, 1); assert.equal(s.round, 2); assert.equal(s.won, false);
  assert.deepEqual(game.toAct(s), [0, 1, 2, 3]);
  assert.throws(() => say(s, 0, "Beaches"), /Already said/, "no repeats, plurals included");
  s = say(s, 0, "Snowman"); s = say(s, 1, "snow man"); s = say(s, 2, "sandcastle"); s = say(s, 3, "SNOWMEN");
  assert.equal(s.won, false, "snowmen is not a simple plural: only 2 of 4");
  s = say(s, 0, "frosty"); s = say(s, 1, "Frosty!"); s = say(s, 2, "frosty"); s = say(s, 3, "olaf");
  assert.equal(s.won, true); assert.equal(s.best, 3); assert.equal(s.trail.at(-1).win, "frosty");
  assert.equal(s.round, 3, "the score is the round it was won in");
});

test("2 players both must match; 3 players need 2", () => {
  let s = game.setup(2, {}, Math.random, seats(["A", "B"]));
  s = say(s, 0, "sun"); s = say(s, 1, "moon"); assert.equal(s.won, false);
  s = say(s, 0, "sky"); s = say(s, 1, "Sky"); assert.equal(s.won, true); assert.equal(s.best, 2);
  let t = game.setup(3, {}, Math.random, seats(["A", "B", "C"]));
  t = say(t, 0, "cat"); t = say(t, 1, "dog"); t = say(t, 2, "Cats"); assert.equal(t.won, true, "2 of 3");
});

test("the host's choice is used and capped", () => {
  let s = game.setup(4, { need: 4 }, Math.random, seats(["A", "B", "C", "D"]));
  assert.equal(s.need, 4);
  for (const [i, w] of ["x", "x", "x", "y"].entries()) s = say(s, i, w);
  assert.equal(s.won, false, "3 of 4 is not enough when the host asked for 4");
  assert.equal(game.setup(3, { need: 7 }, Math.random, seats(["A", "B", "C"])).need, 3);
});

test("computer seats sit out; a seat handed to a computer passes", () => {
  const st = [{ kind: "human", name: "A" }, { kind: "computer", name: "C2" }, { kind: "human", name: "B" }, { kind: "computer", name: "C4" }];
  let s = game.setup(4, {}, Math.random, st);
  assert.deepEqual(s.people, [0, 2]); assert.equal(s.need, 2);
  assert.deepEqual(game.toAct(s), [0, 2]);
  s = say(s, 0, "tea");
  s = game.apply(rt(s), 2, game.bot({ pub: game.publicView(s) }, 2), Math.random);
  assert.equal(s.trail.length, 1, "a pass still lets the round reveal"); assert.equal(s.won, false);
  assert.throws(() => game.setup(4, {}, Math.random, [st[0], st[1], st[3], st[1]]), /at least 2/);
});

test("play again keeps the best, clears the trail and the used words", () => {
  let s = game.setup(2, {}, Math.random, seats(["A", "B"]));
  s = say(s, 0, "a1"); s = say(s, 1, "b1"); s = say(s, 0, "same"); s = say(s, 1, "same");
  assert.equal(s.best, 2);
  assert.deepEqual(game.toAct(s), [0, 1]);
  assert.throws(() => say(s, 0, "more"), /isn't allowed/);
  s = game.apply(rt(s), 1, { t: "again", g: 1 }, Math.random);
  assert.equal(s.won, false); assert.equal(s.trail.length, 0); assert.equal(s.round, 1); assert.equal(s.gameNo, 2);
  assert.throws(() => game.apply(rt(s), 0, { t: "again", g: 1 }, Math.random), /Not your turn|isn't over/, "a second tap does nothing");
  s = say(s, 0, "c1"); s = say(s, 1, "d1"); s = say(s, 0, "c2"); s = say(s, 1, "d2"); s = say(s, 0, "same"); s = say(s, 1, "same");
  assert.equal(s.best, 2, "a slower game keeps the best"); assert.equal(s.wins, 2);
  s = game.apply(rt(s), 0, { t: "again", g: 2 }, Math.random);
  s = say(s, 0, "same"); s = say(s, 1, "same");
  assert.equal(s.best, 1); assert.equal(s.wins, 3);
});

test("random games: never stuck, JSON-safe, nothing secret leaks", () => {
  const pool = ["sun", "moon", "star", "sky", "sea", "fish", "boat", "wave", "sand", "shell", "rock", "tree"];
  for (let g = 0; g < 300; g++) {
    const n = 2 + (g % 7);
    let s = game.setup(n, {}, Math.random, seats(Array.from({ length: n }, (_, i) => "P" + i)));
    for (let step = 0; step < 400 && !s.won; step++) {
      const who = game.toAct(s); assert.ok(who.length > 0, "someone can always act");
      const seat = who[Math.floor(Math.random() * who.length)];
      const free = pool.concat(Array.from({ length: 2000 }, (_, k) => "w" + k)).filter((w) => !s.used.includes(w));
      const w = Math.random() < 0.7 ? free[0] : free[Math.floor(Math.random() * free.length)];
      const before = rt(s);
      s = say(s, seat, w);
      if (s.trail.length === before.trail.length) {
        const pub = JSON.stringify(game.publicView(s));
        assert.ok(!pub.includes('"' + w + '"') || before.used.includes(w), "a locked word is not public");
        for (const j of s.people) if (j !== seat) assert.ok(!JSON.stringify(game.privateView(s, j)).includes('"' + w + '"') || s.words[j] === w);
      }
      assert.deepEqual(rt(s), s);
    }
    assert.ok(s.won, "a game with a small word pool ends");
    const last = s.trail.at(-1), cnt = last.words.filter((w) => w === last.win).length;
    assert.ok(cnt >= s.need, "the win had enough matching words");
  }
});
