# Same Word: progress

## START HERE
**Live now: build 14 (2027-01-01), the current shared kits** (online e980ca45, profile 2.5.2, fx 1.0.4). Back calls off a join that is still waiting for the host (`NET.joining`), and leaving it says nothing. Checks: `manager-data/briefs/kit-rollout-2026-12-31.md`.
**Build 6 (2026-12-30), a fix from a new-user test.** Older build notes follow.
- **Back button** (`js/back.mjs`, the same file in all 8 mini games): the phone's Back closes what is open one layer at a time (rules, My stats, Settings, the Online screen) and asks "Quit this game?" / "Leave the room?" instead of leaving the site. `wireBack()` in app.mjs lists the layers: a new panel needs a line there.
- Letter tails (g, p, y) on the small button lines are no longer cut.
- Checks: new `tests/back-ui.mjs` 36 (fails on build 5), `npm test`, mutation, `tests/local-ui.mjs`. Not run: the real-Firestore test; Back in a live room on two real phones.
- **Tim's calls (plainest built):** the two questions' wording.

Built 2026-12-16 by one builder from `Code Projects/manager-data/briefs/same-word-brief-2026-12-16.md`. **Live, build 5** (Settings shows "Build 5"); code commit `6b6b832` (in person + remote pass, brief `manager-data/briefs/minigames-inperson-remote-brief-2026-12-16.md`). Build 4 = polish pass (`docs/review-2026-12-16.md`).
- **Build 5:** home choices use the wording shared by all 8 mini games: big button **"Online: your own phones"** (note "apart or in the same room") and the one-phone section label **"Together: one phone"**; How to play says the same. Remote checked: online already needs nothing said out loud (words typed, shown on every phone), so no game change. One phone keeps its "Pass to Ana" cover per word (needed: words are secret until the reveal).
- Checks build 5: `npm test` 18/18, `tests/local-ui.mjs` all ok locally (393 WebKit + 1280 Chromium, home with 8 long names fits), home screenshots looked at; LIVE `tests/two-browsers.mjs` all ok (17).

- Live: https://timothyhadfield.github.io/same-word/ (repo TimothyHadfield/same-word, Pages from main / root)
- Tim's words: `direction.md`. File map and rules for working here: `CLAUDE.md`.
- The game: everyone types a word in secret, all are shown at once (3-2-1), then each round everyone types one word that links the words just shown, until enough players say the same word. Everyone wins together; score = rounds.

## What is built
- **Rules** (`js/words.mjs`, `js/game.mjs`): forgiving matching (case, spaces, punctuation, accents, simple plurals: cats/cat, boxes/box, cities/city, glasses/glass; nothing fuzzier, snowmen is not snowman). No word may be said twice in a game. Default "how many must match" = everyone but one, at least 2 (2→2, 3→2, 4→3 … 8→7); host / one-phone setup can pick 2..players.
- **Online** (main way): Make a room → 5-letter code → friends join on their own phones (2–8). Lobby shows the code, who is in, "N of M must match" with −/+ for the host, Start. Shared `_online` kit, Firestore `th-board-games`, gameId `same-word`; the room's turn timeout is off (`turnTimeoutSec: 0`), so nobody's seat is handed to a computer for being slow. A seat the kit hands to a computer (the person left) sits out its rounds. Words stay in each player's private doc until the reveal.
- **One phone**: players 2–8 with names, "Match" stepper. "Pass to Ana" cover; only the tapped player's word box shows; after everyone locks in, the 3-2-1 and the reveal.
- **Table**: round, "3 of 4 match" chip, the latest reveal big (matching words grouped, the winning group green, other repeats blue with ×N), who has locked in, the whole trail (newest first), "Best: N rounds" for the group (stored per set of names on the device; online also per room). Win → "Same word in N rounds!", confetti, Play again (same players) or Done.
- **Polish (build 4, `js/table.mjs`):** no spoilers during the 3-2-1 (top bar keeps the round being revealed; trail, Best, Play again wait); cards turn over one at a time with a flip sound (`revealStep`: 420 ms, quicker for many, ~2 s max), the match turns green last; "So close! 2 of 3" when one short; "New best!" (fewer rounds than the group's best on this device, not on the first win) with the "big" celebration; Share button after a win (Web Share, else clipboard) with the whole trail; home tagline.
- **2026-12-30: profile kit 2.4.2 + shared `online.js` a77165e1** (build 9): the phone's Back closes My stats and Rules, and My stats no longer lists the same average twice. `js/profile.js` and `css/profile.css` copied unchanged; friend-match parts stay off here.
- **2026-12-30: game-pwa kit 1.5.0** (build 7): the "New version" check no longer fires on a deploy that didn't happen. A newer server date is only a hint now; the live files must really differ (`js/pwa.js`, `sw.js`, `tools/pwa-check.mjs` copied unchanged).
- Game log (`_profile` kit, game id `same-word`, co-op: `par: false`, score = rounds, low is good), 3 achievements. PWA kit (offline one-phone play, update pill). Sound kit. House look from Yacht.

## Checks run (2026-12-16, build 4)
- `npm test`: 18 pass (5 new in `tests/table.test.mjs`, seen failing on stubs first). `node tools/mutation-check.mjs`: 25 of 25 caught (6 new).
- `node tests/local-ui.mjs`: all ok, 393 WebKit + 1280 Chromium, local; new checks: round 1 during the count, trail waits, "So close! 2 of 3", round 3 during the winning count, no Play again until turned, Share text, "New best!" on a 1-round win after a 3-round one. The new UI test failed against the old live build first (6 fails).
- `node tests/two-browsers.mjs` on the LIVE build 4: all game checks ok on two phones; its "room code" check expected 5 letters (stale since the 2-digit codes) and was fixed in the test.
- `node tools/pwa-check.mjs`: 18/18. Screenshots looked at: home, near miss, win, new best (393 and 1280).

## Checks run (2026-12-16, build 2)
- `npm test`: 13 pass (matching, plurals, need for 2–8, repeats, grouping/win, a 4-player game, host choice, computer seats, play again + best, 300 random games for secrecy/JSON/no stuck state).
- `node tools/mutation-check.mjs`: 19 breaks, 19 caught (each test seen failing against broken code).
- `node tests/local-ui.mjs <url>`: all ok, WebKit 393×659 and Chromium 1280×800, local server: cover hides the box, Ana's word hidden from Ben, 3-2-1, 4 words shown, reload keeps the game without counting again, "Beaches" refused after "beach", 3 of 4 snowman wins in 2 rounds, game log record, play again keeps the best, 8 players with long names/words: no page scroll, button on screen.
- `node tests/two-browsers.mjs https://timothyhadfield.github.io/same-word/`: all ok on the LIVE site, WebKit, two phones on real Firestore (a throwaway room; the host leaves at the end and the kit's 2-day expiry sweeps it): lobby, secrecy before the reveal, reveal on both, repeat refused, snowman/snowmen no match, win in 3 rounds on both, game log, Play again on both, no page errors.
- `node tools/pwa-check.mjs`: 18/18 (WebKit).
- Screenshots looked at: home, cover, typing, count, reveal, win (393 and 1280), lobby, 8-player reveal at 393.

## NOT verified
- A real iPhone (only Safari's engine headless); the iOS keyboard over the word box.
- The iPhone share sheet itself (tests stub `navigator.share`); how the flip sounds feel at real volume; the reveal mid-animation was not screenshotted.
- Online with 3+ phones, the host's −/+ in the lobby with 3+ people, a player leaving mid-game (seat sits out; only unit-tested), host hand-over.
- Online free-quota cost per game was not measured with the kit's cost tool (one write per word + reveals; small).
- Challenge games (`_profile`): not wired (see decisions).

## Decisions waiting for Tim (defaults are in place)
1. Name "Same Word" (repo `same-word`).
2. "How many must match" default: everyone but one, at least 2 (2→2, 3→2, 4→3, 5→4 … 8→7). Changeable before each game.
3. No challenge-game switch: it's a co-op game with no solo or computer mode, so "quitting is a loss" doesn't fit.
4. Achievements: "In sync" (first match), "Mind meld" (match in 3 rounds or fewer), "Crowd" (match with 6+ players).
5. Icon: two speech bubbles (blue and amber) on navy.
6. Polish pass wording: tagline "Say a word at once. Link them until you match.", "So close! 2 of 3", "New best!", "Share".
7. Reveal speed: one card every 0.42 s (faster with many players). Could be a setting if it feels slow.

## Standing instructions
- No computer player. No commercial version's name, wording or look.
- Kit files are unchanged copies (list in CLAUDE.md).
- Bump `data-version` and every `?v=` in index.html on each deploy.

## Traps
- The parent folder is not a repo: run git only inside `Same_Word` (or its worktree).
- The Edit/Write tools turned `̀`-style escapes in a regex into the real combining characters; accents are handled by `normalize("NFD")` + the a-z0-9 filter instead (mutation-checked).
- The kit never marks a room "finished" (`isOver` is always false) so Play again works; a seat in `toAct` after a win that a computer plays answers "pass" (skip list), never "again".
- The play view keeps a hidden "Done" button with `data-act=quit`; tests must click `#v-settings [data-act=quit]`.
- `.grp` cards only animate while a reveal is in progress (`.groups.flip`); a redraw mid-reveal keeps its place with negative animation delays.
- `tests/two-browsers.mjs` uses the real shared Firestore (a throwaway room, left at the end, swept by the kit's expiry). Don't loop it.

## Rejected
- (none yet)
