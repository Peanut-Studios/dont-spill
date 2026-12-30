# Game repo rules

This repo is one small game made from the studio web template (`MiBingy/web-game-template`). Read `GAME.md` first: it is the design and the scope.

## Scope
- One core verb: carry. One minute a shift, six restaurants. `GAME.md` is the scope.
- Cut features before cutting polish. If it is not in `GAME.md`, it is out of scope.
- `docs/ARCHITECTURE.md` is the contract between modules. Change it together with the code.

## Fairness
- No luck, no fast clicking (hold to stack), every danger is announced, the clock waits for the first plate. The fall is always the player's own doing.
- Never make a tower impossible to save: there has to be time to step under it.

## Stack and layout
- Plain JavaScript ES modules, HTML and CSS. No bundler, no framework, no build step: `game/` is the web build. three.js is vendored.
- Keep the rules pure and runnable in Node (everything listed under Rules in `docs/ARCHITECTURE.md`).
- `window.__pw` exposes the game for the browser smoke test. Keep it working. Never break old saves: `Game.fromJSON` repairs missing fields.
- The code has long lines: a `//` comment in the middle of one switches off the rest of it.

## Look (this game: a 1930s rubber hose cartoon, 3D from above, NOT pixel art)
- Pie eyes, white gloves, two flat tones and an ink outline, painted floors, film grain, iris wipes. Everything is built in code from round shapes (`kit.js`, `people.js`). People face where they go or what they look at.
- Interface: cream paper with thick ink edges, tomato red for the one thing to press. Oleo Script for names, Mouse Memoirs for numbers and buttons, Kreon for text (subsets: `tools/fonts.py`).
- Texts are short and dry. No dashes as punctuation. Never tell players that a person wrote or drew it.
- Keep the top right corner and the bottom right 45 px free: itch.io puts its own buttons there.
- Every asset not made in this repo gets a line in `CREDITS.md` with its source and license.
- After a change of the look: `node tools/thumbs.mjs` (menu pictures) and `node tools/cover.mjs`.

## Balance
- `node tests/playtest.mjs` prints what careful and careless waiters earn in every room. Six at a time must earn one star, three stars must be possible, running with a tall tower must not pay.

## itch.io is switched OFF
- There is no itch.io page yet (project limit), so the folder is called `itch-paused/` and builds skip the upload. Read `itch/` below as `itch-paused/`. Turn it on with `tools/itch_page.sh on` only when z says so and the page exists.
- Until then z plays the private link (a copy of `game/`): republish it after each change.

## Done means
- `tools/verify.sh` passes: syntax check, the playtest (rules and bot runs), the sound check, the web build (under 10 MB) and the browser smoke test, where the bot plays a whole run by clicking the real interface with no script errors.
- Look at the screenshots in `build/screens/` before calling a visual change done.
- The playtest bot (`game/js/bot.js`) still plays the real mechanic. When the mechanic changes, update the bot and keep (or add) checks. Never delete a check to get green.
- `itch/cover.png` (630x500) is up to date: run `node tools/cover.mjs` after art changes. The studio PC uploads it to itch.io by itself within 15 minutes of the change reaching `main`, so never ask the person to upload it.
- `itch/embed.json` holds the itch.io embed size (default 1280x720). Keep it matching the game's layout; the studio PC applies it to the itch.io page automatically.
- `itch/page.json` is the itch.io store page: `tagline`, `genre` (action, adventure, puzzle, platformer, shooter, simulation, strategy, survival, rpg, other, ...), up to 10 `tags` (itch.io tag slugs people search, such as `roguelite` or `pixel-art`; not the genre or platform) and `description` (blank lines split paragraphs, `## ` starts a heading, `- ` lines make a list). Write it from `GAME.md` and keep it up to date. The studio PC applies it automatically.
- `itch/devlog/YYYY-MM-DD-short-name.md` tells players about an update. Add one in the same change whenever the game is public on itch.io and a player would notice what is new or fixed. Leave it out for internal, docs or store page work and before the game is public. The studio PC publishes it as an itch.io devlog by itself once that build is live, so never post by hand. The file starts with a `---` line, `title: ...`, `type: general` (`major` only for real new content, never for fixes) and another `---` line, then the text (same markup as the `page.json` description, plus `**bold**`). Keep it short and in plain words for players: what changed and what they had complained about. Only claim what this update contains and you have checked, and name known problems that are still open. One file per update; a posted file is never posted again.
- Work on a `claude/*` branch and push it. A green build of the branch ships it: `automerge.yml` merges its PR, or opens one itself (or merges the branch straight into main) when none is open, and `main` auto-ships to itch.io. Open a PR when your session can; it is fine if it cannot. Never ask the person to click or merge. To keep a branch from shipping, open it as a draft PR or label its PR `hold`.

## Git
- Small commits with plain messages. PR description: what changed, how it was verified (paste the playtest output).
