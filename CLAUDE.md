# Same Word (say a word at the same time until enough of you match)

Live: https://timothyhadfield.github.io/same-word/ (repo TimothyHadfield/same-word, Pages from main / root).
Read progress.md first, and direction.md for Tim's words. Tim's global rules and Code Projects/CLAUDE.md apply.

- Plain static site, no build step. `npm test` = node tests for the rules (`tests/*.test.mjs`, a few seconds).
- `js/words.mjs` the pure rules (matching, how many must match, repeats, win). `js/game.mjs` the game in the shape the `_online` kit wants (also used for one phone). `js/app.mjs` the page, including the online room (it imports `js/online.js` only when a room is opened or resumed).
- Online: shared kit `_online`, Firestore project `th-board-games`, gameId `same-word`. No rules change was needed (the rules take any gameId). Never write to live Firestore from unit tests.
- Kit copies, unchanged (`-text` in .gitattributes): js/online.js, js/fx.js, js/profile.js, js/pwa.js, sw.js, css/profile.css, tools/make-icons.mjs, tools/pwa-check.mjs. Update by re-copying from `Board and Card Games/_<kit>/`. online.js is loaded as `online.js?v=<stamp>` (`node _online/tools/stamp.mjs`).
- `js/back.mjs` = the phone's Back button, `tests/back-ui.mjs` its check (`node tests/back-ui.mjs`): the same two files in all 8 mini games, so change them everywhere together.
- Bump `data-version` on the pwa.js tag in index.html and every `?v=` together on each deploy that changes files.
- No commercial version's name, wording or look anywhere (site, docs, commit messages).
