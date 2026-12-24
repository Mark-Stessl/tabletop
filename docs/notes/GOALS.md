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

- [ ] Fill the empty slots: title, dice, game figure, card backs
- [ ] Show the avatar in the Stadtgold, Orakel and Pecunia lobbies too (the other seven games do)
- [ ] Give players their favourite colour in a match where it is still free
- [ ] Flutwacht's profile figures are still the old pawns: draw figures that fit the sea

## Flutwacht

- [ ] Test: a whole game with 6 players on the sea chart on the deployed site (boats, ports, player bar)
- [ ] Test with friends: the action buoys and the quick game (short and fun enough now? does the sinking after a cannon shot look right?)

## Eichhörnchenalarm

- [ ] Play it with friends online and tell what feels off (lobby, table, the pulls of other players)
- [ ] Test with 6 players
- [ ] The host's tab runs the physics: if it is closed during a pull, the match waits for it to come back

## Zinnenwacht

- [ ] Test with 4 players
- [ ] The short variant (Eilritt), not playable online yet

## Schnappalarm

- [ ] Test on a phone (lobby, top-left plate, win screen) and with 6 players

## Orakel

- [ ] Play a whole game on the deployed site (Mark)

## Skins, coins, shop, achievements

- [ ] Skins for dice and for game characters
- [ ] Open the shop for more than the Flutwacht figures: the other games' figures (Bär, Kora and Glimm among them) and the colours (prices are placeholders; the database must then accept colours above 11)
- [ ] Achievements

## Phone overhaul (later, not now)

- [ ] Phone view for the games still in 3D on phones: Schnappalarm, Seeschlacht, Eichhörnchenalarm, Zinnenwacht (Stadtgold and Hoppelstumpf are not offered on phones)
- [ ] Fixed rules for responsive layouts, then go over every screen of every game

## Ideas

- [ ] Hoppelstumpf map "Hängebrücken" (concept 5): Mark likes it too, kept for later

## New game ideas

Games that already exist elsewhere get our own name, art and world; rules may stay close, names and pictures may not.

- [ ] Island settlers like Catan (own world, own resources, own name)
- [ ] Table football (1 against 1 or 2 against 2; needs physics, the host decides the ball)
- [ ] Minigolf (maybe: own courses; needs physics)
- [ ] Bluffing bar like Liar's Bar (own tavern, characters and name)
- [ ] Wobbly tower like Jenga (own pieces and name; needs physics)
- [ ] Who is it? like Guess Who (German streamers, European kings, internet personalities; living people only with their OK)
- [ ] Snake
- [ ] Reise nach Jerusalem
- [ ] Das Spiel des Lebens
- [ ] 3D chess
- [ ] Exploding Kittens
- [ ] Risiko
- [ ] Lambs and Tigers (board game)
- [ ] Volleyball in first person (needs physics: Rapier, already used for the dice; the host must decide the ball so everyone sees the same)
