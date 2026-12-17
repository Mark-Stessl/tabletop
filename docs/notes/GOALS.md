# Goals

What Tabletop is for, what is done, what is next, what is broken. Keep it current: move finished things to DONE.md and
add new ones with every patch.
Edit the files here in docs/notes/; the pages in the root are built from them (`node scripts/pages.mjs`).
A new game goes into the README game table (`scripts/readme.mjs`) and gets its own section here; whatever is
not right yet is added as an open point, and finished points and game ideas are removed. Bigger work (an overhaul, a new look) gets its own section here, split into points.
`node scripts/goals.mjs <game>` lists the open goals a change may have finished; `patchlog.mjs` runs it by itself. Changes: [PATCHNOTES.md](PATCHNOTES.md).

**The goal:** board and card games in 3D that friends play together online in the browser, each in its own
room with its own look, smooth enough to play every day. All games and looks are our own.

Finished work, what we learned and which mistakes we fixed: [DONE.md](DONE.md). When something here is done, move it there.

## Profile page

- [ ] Try the new profile (inventory layout) on the deployed site: figure, colour, name, locked things, gear menu (Mark)
- [ ] Fill the empty slots: title, dice, game figure, card backs
- [ ] A colour picker for the profile
- [ ] Show the avatar to other players in all six lobbies, and give them their favourite colour where it is free (after the profile page)

## Skins, coins, shop, achievements (after accounts)

- [ ] Skins for dice and for game characters
- [ ] A shop to spend them: buy locked avatars and colours (the prices shown are placeholders; the database must then accept colours above 11 and avatars above 31)
- [ ] Achievements
- [ ] Coins and unlocked things are decided on the server side, so they cannot be faked

## Phone overhaul (later, not now)

- [ ] No 3D rooms on phones: only the middle of the table (card pile and what is played) on a dark background, like the Uno video game; do this for most games
- [ ] Fixed rules for responsive layouts, then go over every screen of every game
- [ ] Games that still show 3D on a phone get lighter models and load fast (heaviest: Stadtgold city ~518k triangles and `board.glb` 2.2 MB, Hoppelstumpf `hp_tops` 133k triangles; Blender preview first)

## To do

- [ ] Mensch ärgere dich nicht: play a game on the 6er board on the deployed site (look, safe fields, player bar with six) (Mark)
- [ ] Orakel: play a whole game on the deployed site (Mark)
- [ ] Play a game with 7–8 real players (Mark)
- [ ] Crocodoc: play a whole game on the deployed site, with bots and with a friend (Mark)
- [ ] Crocodoc: test on a phone (lobby, top-left plate, win screen) and with 6 players
- [ ] Crocodoc: check the coins after a few games: rounds end fast, so they must stay low (pace 3, a round under a minute pays nothing) (Mark)
- [ ] Crocodoc: the hand and sleeve look (glove, arm length) – look at it and tell what still feels off (Mark)
- [ ] Crocodoc: listen to the music (Lagune) to the new sounds (bite, finger on tooth, win, out, bubbles) and say what to change (Mark)
- [ ] Crocodoc: unlock the locked profile figures (Bär, Löwe, Hai, Dino) once the shop is there; own figures for the bear
- [ ] Crocodoc: skins for the animal – first a lion like the toy (yellow body, brown mane, red eye, big muzzle; Mark has a picture), later the blue dino and the shark from the same toy set

## Ideas

- [ ] Hoppelstumpf map "Hängebrücken" (concept 5): Mark likes it too, kept for later

## New game ideas

- [ ] Snake
- [ ] Reise nach Jerusalem
- [ ] Das Spiel des Lebens
- [ ] 3D chess
- [ ] Exploding Kittens
- [ ] Risiko
- [ ] Malefiz
- [ ] Lambs and Tigers (board game)
- [ ] Volleyball in first person
- [ ] Affenalarm
- [ ] Schiffe versenken
