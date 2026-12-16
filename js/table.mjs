// Same Word: what the table shows around the rules (pure, no DOM; tested in tests/table.test.mjs).
import { groupWords } from "./words.mjs";

const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

// The round the top bar shows. During the 3-2-1 it is the round being revealed (the game has already
// moved on, or not, and showing that would give the result away before the words appear).
export function shownRound(p, counting) {
  return counting ? Math.max(1, p.trail.length) : p.round;
}

// How close one round came: the biggest group of same words, and whether it was one short of a match.
export function closeness(words, need) {
  const g = groupWords(words)[0], top = g ? g.seats.length : 0;
  return { top, need, near: top >= 2 && top === need - 1 };
}

// A new best: fewer rounds than the group's best before this game. The group's first win isn't one.
export function beatsBest(prev, rounds) {
  return prev != null && rounds < prev;
}

// The text "Share" sends after a win: the result, every round's words, then the link. "" before a win.
export function shareText(p, url) {
  if (!p.won || !p.trail.length) return "";
  const rows = p.trail.map((t, r) => (r + 1) + ". " + groupWords(t.words).map((g) => g.word + (g.seats.length > 1 ? " ×" + g.seats.length : "")).join(" · "));
  return [`Same Word: ${p.need} of ${p.people.length} matched in ${plural(p.trail.length, "round")}`, ...rows, url].filter((x) => x !== "").join("\n");
}

// Milliseconds between cards in the reveal: one card at a time, quicker when there are many (about 2 s at most).
export function revealStep(cards) {
  if (cards <= 1) return 0;
  return Math.max(250, Math.min(420, Math.floor(2100 / (cards - 1))));
}
