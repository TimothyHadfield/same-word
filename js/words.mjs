// Same Word: the pure rules. No DOM, no randomness. Shared by the page, the online game and the tests.

// The key two words are compared by: case, spaces, punctuation and accents ignored, simple plurals
// folded to the singular (cats/cat, boxes/box, cities/city, glasses/glass). Nothing fuzzier.
export function wordKey(w) {
  let k = String(w == null ? "" : w).normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (k.length > 4 && k.endsWith("ies")) k = k.slice(0, -3) + "y";
  else if (k.length > 4 && /(ss|sh|ch|x|z)es$/.test(k)) k = k.slice(0, -2);
  else if (k.length > 3 && k.endsWith("s") && !k.endsWith("ss")) k = k.slice(0, -1);
  return k;
}

// What a player typed, tidied for showing: one line, single spaces, at most 30 characters.
export const MAX_LEN = 30;
export function cleanWord(w) { return String(w == null ? "" : w).replace(/\s+/g, " ").trim().slice(0, MAX_LEN); }

// How many players must say the same word. Default: everyone but one, at least 2
// (2 players: 2, 3: 2, 4: 3, 5: 4 ... 8: 7). The host may pick any number from 2 to the number of players.
export function needFor(players, chosen) {
  const n = Math.max(2, Math.floor(players) || 2);
  const c = Math.floor(Number(chosen));
  if (Number.isFinite(c) && c >= 2) return Math.min(n, c);
  return Math.max(2, n - 1);
}

// Why a word can't be used, or "" if it can. used = keys already said in this game.
export function wordProblem(w, used) {
  const t = cleanWord(w), k = wordKey(t);
  if (!k) return "Type a word.";
  if ((used || []).includes(k)) return "Already said this game.";
  return "";
}

// Group one round's words by key, biggest group first (ties: the order the first word was given).
// words: array of strings (null/"" = no word from that seat). Returns [{ key, word, seats: [i...] }].
export function groupWords(words) {
  const map = new Map();
  (words || []).forEach((w, i) => {
    const k = wordKey(w); if (!k) return;
    if (!map.has(k)) map.set(k, { key: k, word: cleanWord(w), seats: [], first: i });
    map.get(k).seats.push(i);
  });
  return [...map.values()].sort((a, b) => b.seats.length - a.seats.length || a.first - b.first).map(({ key, word, seats }) => ({ key, word, seats }));
}

// The group that wins the round, or null: the biggest group with at least `need` players.
export function winningGroup(words, need) {
  const g = groupWords(words)[0];
  return g && g.seats.length >= need ? g : null;
}
