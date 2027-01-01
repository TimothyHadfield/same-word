# Same Word: chat log

## 2026-12-16 — built from scratch (builder)
- Brief: `manager-data/briefs/same-word-brief-2026-12-16.md` (+ the 12-15 wave brief). Reference: Yacht (look, structure, PWA, tests), Wavelength / Mystery Face (online kit wiring; kit online.js stamp e6cebf84).
- Built rules + kit game, online rooms first (build 1, live 47102e0), then layout fixes for 8 players, UI/PWA tests (build 2, live 6361c70).
- Verified: unit 13/13, mutation 19/19, local UI both widths, two phones on the live site, PWA 18/18.
- Left for Tim: name, match rule default, no challenge switch, achievement names, icon (progress.md).

## 2026-12-16 — polish pass (builder, brief `manager-data/briefs/minigames-polish-brief-2026-12-16.md`)
- Played it headlessly, wrote `docs/review-2026-12-16.md`. Main find: the top bar gave the result away during the 3-2-1.
- Built (build 4, live 518623c): no spoilers, card-by-card reveal, "So close!", "New best!", Share, home tagline. Logic in `js/table.mjs`.
- Verified: unit 18/18, mutation 25/25, local UI both widths (failed on the old build first), two phones on live, PWA 18/18.

## 2026-12-16 — in person + remote pass, build 5 (builder, brief `manager-data/briefs/minigames-inperson-remote-brief-2026-12-16.md`)
- Tim: "make each one supported so that you can play in person well and easily, but also a remot option". Checked both modes: online already needs no talking. Home wording now shared by all 8 mini games ("Online: your own phones" / "Together: one phone"). Live 6b6b832.

## 2026-12-30 — new-user fix, build 6 (builder, manager's brief)
- Asked: Back left the site while a panel or a game was open. Fixed; `js/back.mjs` and `tests/back-ui.mjs` are the same files in all 8 mini games.

## 2027-01-01 — shared kits, build 14 (builder rollout-C)
- online e980ca45, profile 2.5.2, fx 1.0.4; Back calls off a join in progress, no message after leaving one.
