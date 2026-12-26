# Duel arena 3D (experiment)

A playable 3D anime version of the duel arena, made on 2026-12-24 as an experiment: Claude Opus 5.6 got the decisions
in `docs/design_notes.md` and creative freedom, for the arena only. It is separate from the 2D version in `duel-arena/`.

**To play:** double-click `dist/duel-arena-3d.html`. It opens in Chrome, Edge or Firefox on a PC. Nothing to install, no
internet needed, no cost. Start with **Lesson** (old Alden teaches every move), then **Ladder** (five duels).

| Do | Mouse and keyboard | Gamepad |
|---|---|---|
| Pick a weak spot | move the mouse | right stick |
| Strike it | left click | RT |
| Guard it | hold right click (or Q) | LT |
| Feint | right click while your own strike winds up | LT |
| Walk / sprint | W A S D / Shift | left stick / press it |
| Sidestep, back step, slide forward / roll | Space / Shift + Space | A |
| Kick (breaks a guard) | F | B |
| Go for their sword | E | Y |
| Bind wounds | hold R | X |
| First or third person | V | press right stick |
| Pause / sound off | Esc / M | Start |

| Hide everything (for recording) | U | |
| Rematch | T | |

**Weapons.** Any skin can carry any weapon. Bow and staff: left click shoots or casts from afar and strikes up close, E is the
slow strong shot. Knives: left click throws one from afar. The shield guards heart and ribs together.

**Making a video.** After a duel choose **Watch replay**, then a camera, a length and **Tall 9:16** or **Wide 16:9**, then
**Save video**. It saves an MP4 or WebM to the downloads folder, in Chrome or Edge. Options has "Who plays you": the computer.

## What comes from Scott's decisions

- Fixed fatal weak spots: heart, head, left ribs, right ribs, both thighs, and the back (only from behind).
- The mouse aims, a button strikes; the defender has to guard the right spot in time. Feints work.
- Wounds start a bleed-out clock, more wounds run it faster. The heart kills at once, with no last stand.
- Binding wounds takes a few seconds and leaves you open. Back steps, sidesteps, slides and rolls.
- Stamina slows you down and never reaches zero. Blocking wears the blade.
- Armour covers a spot, weakens, then the next hit lands clean (here: one heart plate each).
- About 1 block in 100 costs you the sword, more when tired. Disarm: 30% on a fresh opponent, 70% on an exhausted one.
- Bare hands when disarmed; walk over the sword to pick it up. Last stand: once, ten seconds, stronger and faster.
- Human, elf, dwarf and orc; thin, long and great swords. The demon lord's land lies west, the free cities east.
- The level advantage is capped at 20%. A perfect block staggers any level.

## What I made up (change anything)

- The name Dawnline, the six fighters, their names, looks and lines, the ladder and the ranks.
- All numbers: speeds, damage, stamina costs. They sit together in `src/game/rules.js`.
- The heart is the slowest strike; a guard raised at the last moment is a "perfect block"; a kick breaks a guard.
- Third person is the starting camera, first person is one key away, because the camera is still undecided.

Not in here yet: more than two fighters, online play. No token, no money, nothing is sent anywhere.

## For whoever builds on it

```
npm install
npm test          # 26 checks of the fight rules, no graphics needed
npm run build     # writes dist/duel-arena-3d.html
```

- `src/game/` the fight: rules, duel, computer opponent. No graphics, so it can be tested and later run on a server.
- `src/char/` fighters: skeleton, poses, cloth and hair, faces, weapons. `src/world/` arena, sky, floor, effects.
- `src/play/` camera, input, on-screen display, lesson, one match. `src/ui/` menus. `src/engine/` drawing and sound.
- `src/char/cuts.js` holds the eight sword swings; `poses.js` the other moves; `rig.js` plants the feet and carries momentum from one move to the next.
- `src/world/elements.js` holds the elemental sword trails. No fighter has one yet: set `element` on a fighter in `src/play/roster.js` once Scott has picked.
- `moves/` is the move review page. `node tools/moves.mjs` builds it into `dist/moves/`; add `diag:0.5:1.3` to save pictures of one move. `node tools/soak.mjs` plays whole fights and reports broken frames.
- `src/world/arenas/` holds the themed arenas (Moonwell Shrine, Dragon's Grave, Heavenreach, Rootheart, Crown of Frost, Field of a Thousand Swords; all names are placeholders). `venue.js` is the shared kit, `index.js` the list. Dawnline is still `src/world/arena.js`. Pick one in the title menu under Arena, or while choosing fighters.
- `arenas/` is the arena chooser page. `node tools/arenas.mjs` builds it into `dist/arenas/`; add `moon` or `moon:wide` to save a picture.
- `node tools/mocap.mjs <folder of Mixamo FBX files> --all <out>` followed by `node tools/mocap-pick.mjs <out>` turns recorded motion into data for our fighters, and the review page then shows it next to our own moves. The FBX files and `moves/mocap.json` stay out of the repository because this repository is public and the licence does not allow passing the animations on.
- **Which movements the fight uses** (Scott's picks, 2026-12-25): all sword strikes, the chain, dodges, guard, disarm and sprint are the anime style; the stance, walking, circling, the kick, being hit and falling are Mixamo recordings, played by `src/char/live.js` as a layer over the posed body. `Match` gives this to every fighter unless its config names a `style`.
- The recordings are allowed inside the game but not in this public repository. `node tools/mocap-live.mjs <one-handed sword folder> <great sword folder>` makes `moves/live.json` (git-ignored; a copy is in the project files, `gaming/motion/live.json`), and `npm run build -- --full` builds the complete game into `dist/full/`. A build without `--full` still works and uses posed versions of those six moves.
- `node tools/soak.mjs game` runs whole fights with exactly what the game uses.
- `src/char/anime.js` is a second style for every move, timed the way anime fights are (hold, cross the middle in a few frames, freeze). An `Actor` uses it when its `style` is `'anime'`; `FLAIR` in `src/game/rules.js` gives that fighter its own rhythm (longer wind-ups, dashes that reach further, quicker chains, being thrown further), so choosing the style also changes how the fight plays. `src/char/echo.js` draws the afterimages. The moves page shows each version in its own window with its own opponent. `moves/clips.js` names and links the clip studied for each move; no footage is in this project. `node tools/soak.mjs anime` runs whole fights with it.
- `tools/` sculpts the fighters (`npm run bake` writes `src/assets/`), cuts the fonts, builds the page and takes test pictures.
  Every model is made by code in this folder. Downloaded: three.js, three fonts and some recorded sounds (below).
- `tools/skins.mjs` sculpts the eight skins after Scott's approved paintings (one look each; skins change looks only and use the human numbers).
- `src/assets/art/` holds small copies of those paintings for the menus. `src/assets/sounds/` holds recorded sounds, all CC0 (no credit needed): Kenney Impact Sounds, Kenney RPG Audio, StarNinjas 20 Sword Sound Effects.
- `src/play/replay.js` records a duel, plays it back with its own cameras and films it.
- Open the built page with `#measure` at the end of its address to measure the frame rate in five fights.
- Options and ladder progress are kept by the browser on that PC.

three.js is under the MIT licence. Reggae One, Yuji Boku and Saira Extra Condensed are under the SIL Open Font License; the
notices are at the end of the built page. "Saira" is a reserved name for the unchanged font, so check that before publishing.

## Not checked

Built and tested on a machine without a graphics card: every screen, the whole lesson and all five duels run without
errors there. Frame rate on a real PC, how the fight feels in the hand, how it sounds, and a real gamepad still need a person.
