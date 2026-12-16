# Same Word: progress

## START HERE
Built 2026-12-16 by one builder from `Code Projects/manager-data/briefs/same-word-brief-2026-12-16.md`. **Live, build 2** (Settings shows "Build 2"); code commit `6361c70`.

- Live: https://timothyhadfield.github.io/same-word/ (repo TimothyHadfield/same-word, Pages from main / root)
- Tim's words: `direction.md`. File map and rules for working here: `CLAUDE.md`.
- The game: everyone types a word in secret, all are shown at once (3-2-1), then each round everyone types one word that links the words just shown, until enough players say the same word. Everyone wins together; score = rounds.

## What is built
- **Rules** (`js/words.mjs`, `js/game.mjs`): forgiving matching (case, spaces, punctuation, accents, simple plurals: cats/cat, boxes/box, cities/city, glasses/glass; nothing fuzzier, snowmen is not snowman). No word may be said twice in a game. Default "how many must match" = everyone but one, at least 2 (2→2, 3→2, 4→3 … 8→7); host / one-phone setup can pick 2..players.
- **Online** (main way): Make a room → 5-letter code → friends join on their own phones (2–8). Lobby shows the code, who is in, "N of M must match" with −/+ for the host, Start. Shared `_online` kit, Firestore `th-board-games`, gameId `same-word`; the room's turn timeout is off (`turnTimeoutSec: 0`), so nobody's seat is handed to a computer for being slow. A seat the kit hands to a computer (the person left) sits out its rounds. Words stay in each player's private doc until the reveal.
- **One phone**: players 2–8 with names, "Match" stepper. "Pass to Ana" cover; only the tapped player's word box shows; after everyone locks in, the 3-2-1 and the reveal.
- **Table**: round, "3 of 4 match" chip, the latest reveal big (matching words grouped, the winning group green, other repeats blue with ×N), who has locked in, the whole trail (newest first), "Best: N rounds" for the group (stored per set of names on the device; online also per room). Win → "Same word in N rounds!", confetti, Play again (same players) or Done.
- Game log (`_profile` kit, game id `same-word`, co-op: `par: false`, score = rounds, low is good), 3 achievements. PWA kit (offline one-phone play, update pill). Sound kit. House look from Yacht.

## Checks run (2026-12-16)
- `npm test`: 13 pass (matching, plurals, need for 2–8, repeats, grouping/win, a 4-player game, host choice, computer seats, play again + best, 300 random games for secrecy/JSON/no stuck state).
- `node tools/mutation-check.mjs`: 19 breaks, 19 caught (each test seen failing against broken code).
- `node tests/local-ui.mjs <url>`: all ok, WebKit 393×659 and Chromium 1280×800, local server: cover hides the box, Ana's word hidden from Ben, 3-2-1, 4 words shown, reload keeps the game without counting again, "Beaches" refused after "beach", 3 of 4 snowman wins in 2 rounds, game log record, play again keeps the best, 8 players with long names/words: no page scroll, button on screen.
- `node tests/two-browsers.mjs https://timothyhadfield.github.io/same-word/`: all ok on the LIVE site, WebKit, two phones on real Firestore (a throwaway room; the host leaves at the end and the kit's 2-day expiry sweeps it): lobby, secrecy before the reveal, reveal on both, repeat refused, snowman/snowmen no match, win in 3 rounds on both, game log, Play again on both, no page errors.
- `node tools/pwa-check.mjs`: 18/18 (WebKit).
- Screenshots looked at: home, cover, typing, count, reveal, win (393 and 1280), lobby, 8-player reveal at 393.

## NOT verified
- A real iPhone (only Safari's engine headless); the iOS keyboard over the word box.
- Online with 3+ phones, the host's −/+ in the lobby with 3+ people, a player leaving mid-game (seat sits out; only unit-tested), host hand-over.
- Online free-quota cost per game was not measured with the kit's cost tool (one write per word + reveals; small).
- Challenge games (`_profile`): not wired (see decisions).

## Decisions waiting for Tim (defaults are in place)
1. Name "Same Word" (repo `same-word`).
2. "How many must match" default: everyone but one, at least 2 (2→2, 3→2, 4→3, 5→4 … 8→7). Changeable before each game.
3. No challenge-game switch: it's a co-op game with no solo or computer mode, so "quitting is a loss" doesn't fit.
4. Achievements: "In sync" (first match), "Mind meld" (match in 3 rounds or fewer), "Crowd" (match with 6+ players).
5. Icon: two speech bubbles (blue and amber) on navy.

## Standing instructions
- No computer player. No commercial version's name, wording or look.
- Kit files are unchanged copies (list in CLAUDE.md).
- Bump `data-version` and every `?v=` in index.html on each deploy.

## Traps
- The parent folder is not a repo: run git only inside `Same_Word` (or its worktree).
- The Edit/Write tools turned `̀`-style escapes in a regex into the real combining characters; accents are handled by `normalize("NFD")` + the a-z0-9 filter instead (mutation-checked).
- The kit never marks a room "finished" (`isOver` is always false) so Play again works; a seat in `toAct` after a win that a computer plays answers "pass" (skip list), never "again".
- `tests/two-browsers.mjs` uses the real shared Firestore (a throwaway room, left at the end, swept by the kit's expiry). Don't loop it.

## Rejected
- (none yet)
