// Same Word: the game in the shape the shared online kit wants (js/online.js = _online/online.js).
// The one-phone game drives the same functions directly.
//
// A round: every player locks in one word in secret (their private doc only). When the last one is
// in, all words are revealed at once and added to the trail. If at least `need` players said the same
// word, everyone wins together; the score is the number of rounds. Otherwise the next round starts:
// one word that links the words just revealed. A word already said in this game can't be used again.
// After a win anyone may start the next game (the trail clears, the group's best stays).
//
// A computer seat (an open seat the host started with) sits out: there is no computer player. A seat
// the kit hands to a computer mid-game (its person left) passes its rounds ("pass").
import { wordKey, cleanWord, needFor, wordProblem, groupWords, winningGroup } from "./words.mjs";

const clean = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
export const MIN_PLAYERS = 2, MAX_PLAYERS = 8;

export const game = {
  id: "same-word", minSeats: 2, maxSeats: MAX_PLAYERS,

  // options: { need: number of players who must match (null = everyone but one, at least 2) }
  setup(n, options, rng, seats) {
    const o = options || {}, people = [];
    for (let i = 0; i < n; i++) if (!seats || !seats[i] || (seats[i].kind !== "computer" && seats[i].kind !== "empty")) people.push(i);
    if (people.length < MIN_PLAYERS) throw new Error("Same Word needs at least 2 players.");
    return {
      v: 1, n,
      names: Array.from({ length: n }, (_, i) => clean(seats && seats[i] && seats[i].name, 20) || "Player " + (i + 1)),
      people, need: needFor(people.length, o.need), chosen: o.need == null ? null : needFor(people.length, o.need),
      round: 1, words: Array(n).fill(null), trail: [], used: [], won: false, best: null, gameNo: 1, wins: 0, skip: [],
    };
  },

  toAct(s) {
    if (s.won) return s.people.filter((i) => !s.skip.includes(i));
    return s.people.filter((i) => s.words[i] == null);
  },

  apply(s, seat, a, rng) {
    if (!a || !game.toAct(s).includes(seat)) throw new Error("Not your turn.");
    if (a.t === "pass") {                       // a computer playing an away player's seat
      if (s.won) s.skip.push(seat); else { s.words[seat] = ""; reveal(s); }
      return s;
    }
    if (a.t === "again") {
      if (!s.won) throw new Error("The game isn't over.");
      if (a.g != null && a.g !== s.gameNo) throw new Error("A new game already started.");
      s.gameNo++; s.round = 1; s.words = Array(s.n).fill(null); s.trail = []; s.used = []; s.won = false; s.skip = [];
      return s;
    }
    if (a.t === "word" && !s.won) {
      const why = wordProblem(a.w, s.used);
      if (why) throw new Error(why);
      s.words[seat] = cleanWord(a.w);
      reveal(s);
      return s;
    }
    throw new Error("That move isn't allowed now.");
  },

  publicView(s) {
    return { n: s.n, names: s.names, people: s.people, need: s.need, chosen: s.chosen, round: s.round,
      locked: s.people.map((i) => s.words[i] != null), trail: s.trail, used: s.used, won: s.won, best: s.best, gameNo: s.gameNo, wins: s.wins };
  },

  // Only this seat's word for the round in progress (null until locked in).
  privateView(s, seat) { return s.won || s.words[seat] == null ? {} : { word: s.words[seat] }; },

  bot(ctx, seat) { return { t: "pass" }; },

  isOver() { return false; },   // after a win the table stays open for "Play again"
};

// All words in: reveal them together, check for a win, or move to the next round.
function reveal(s) {
  if (s.people.some((i) => s.words[i] == null)) return;
  const words = s.words.slice(), win = winningGroup(words, s.need);
  s.trail.push({ words, win: win ? win.key : null });
  groupWords(words).forEach((g) => { if (!s.used.includes(g.key)) s.used.push(g.key); });
  s.words = Array(s.n).fill(null);
  if (win) { s.won = true; s.wins++; s.best = s.best == null ? s.round : Math.min(s.best, s.round); }
  else s.round++;
}

export { wordKey, groupWords };
