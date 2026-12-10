# Goals

What Tabletop is for, what is done, what is next, what is broken. Keep it current: move finished things to DONE.md and
add new ones with every patch. Changes: [PATCHNOTES.md](PATCHNOTES.md).

**The goal:** board and card games in 3D that friends play together online in the browser, each in its own
room with its own look, smooth enough to play every day. All games and looks are our own.

Finished work, what we learned and which mistakes we fixed: [DONE.md](DONE.md). When something here is done, move it there.

## General

- [ ] Tailwind CSS (v4, Vite plugin) for new UI, so shadcn/ui components can be used; today everything is hand-written CSS in `client/src/ui/styles.css` (~13,600 lines). Move old screens over bit by bit, not all at once
- [ ] Phone performance: lighter models for phones (Blender preview first). Heaviest meshes: Hoppelstumpf `hp_tops` 133k triangles (stump tops), Stadtgold city mesh ~518k triangles; both are drawn again into the shadow map
- [ ] Phones: check all five games on a real phone after the phone pass (top bars, name plates, Stadtgold lobby, game picker first on the start page) (Mark)

## To do


- [ ] Orakel: play a whole game on the deployed site, desktop and phone (Mark)
- [ ] Stadtgold: check the new buildings, roofs and plaster in the game (Mark)
- [ ] Check every game on a phone (375–390 px) and with 7–8 players (Mark, on the deployed site)

## To fix

- [ ] Stadtgold: figures sinking into the board while moving (snake raised a little): check in the game (Mark)

- [ ] Download size of `board.glb` (2.2 MB, Draco) grew with the detail; keep an eye on load time on mobile

## Ideas

- [ ] Hoppelstumpf: new maps
- [ ] Farbblitz: character models for the players (preview built in Blender: bald low-poly figure with huge eyes, blue turtleneck, overalls in the seat colour, same body for everyone; still to do: put them in the game)
  - [ ] Farbblitz characters: shocked eyes when someone gets +4 or more, a grin when they win (on top of the idle breathing, head tilt and eyes following the turn)

## New game ideas

- [ ] Pecunia non olet
- [ ] Snake
- [ ] Reise nach Jerusalem
- [ ] Das Spiel des Lebens
- [ ] 3D chess
- [ ] Exploding Kittens
- [ ] Risiko
