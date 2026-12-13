# Goals

What Tabletop is for, what is done, what is next, what is broken. Keep it current: move finished things to DONE.md and
add new ones with every patch. Bigger work (an overhaul, a new look) gets its own section here, split into points.
`node scripts/goals.mjs <game>` lists the open goals a change may have finished; `patchlog.mjs` runs it by itself. Changes: [PATCHNOTES.md](PATCHNOTES.md).

**The goal:** board and card games in 3D that friends play together online in the browser, each in its own
room with its own look, smooth enough to play every day. All games and looks are our own.

Finished work, what we learned and which mistakes we fixed: [DONE.md](DONE.md). When something here is done, move it there.

## Orakel look (preview on a branch, waiting for Mark)

- [ ] Brass-and-stars plates and buttons, one score plate with round and dealer
- [ ] Cards are dealt from the deck into the hand
- [ ] New round-end screen (the oracle's verdict)

## General

- [ ] Phone performance: lighter models for phones (Blender preview first). Heaviest meshes: Hoppelstumpf `hp_tops` 133k triangles (stump tops), Stadtgold city mesh ~518k triangles; both are drawn again into the shadow map

## To do

- [ ] Orakel: play a whole game on the deployed site, desktop and phone (Mark)
- [ ] Check every game on a real phone (375–390 px: top bars, name plates, Stadtgold lobby, game picker first on the start page) and with 7–8 players (Mark, on the deployed site)

## To fix

- [ ] Stadtgold: figures sinking into the board while moving (snake raised a little): check in the game (Mark)
- [ ] Download size of `board.glb` (2.2 MB, Draco) grew with the detail; keep an eye on load time on mobile

## Ideas

- [ ] Hoppelstumpf: new maps
- [ ] Farbblitz: figures on phones once they are checked on a real old phone (Mark: check `?figures=on` on the old phone first)

## New game ideas

- [ ] Pecunia non olet
- [ ] Snake
- [ ] Reise nach Jerusalem
- [ ] Das Spiel des Lebens
- [ ] 3D chess
- [ ] Exploding Kittens
- [ ] Risiko
