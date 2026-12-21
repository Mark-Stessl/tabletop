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
- [ ] A colour picker for the profile
- [ ] Show the avatar to other players in all six lobbies, and give them their favourite colour where it is free (after the profile page)

## Eichhörnchenalarm

- [ ] Play it with friends online and tell what feels off (lobby, table, the pulls of other players)
- [ ] Coins for finished matches (needs the game in the coin pace table in supabase first)
- [ ] Phone view and a test with 6 players
- [ ] Music and sounds (branch pulled, squirrels landing, win)
- [ ] The host's tab runs the physics: if it is closed during a pull, the match waits for it to come back

## Zinnenwacht

- [ ] Play it with friends online and tell what feels off (lobby, table, bots)
- [ ] Phone view and a test with 4 players
- [ ] The short variant (Eilritt) and a game figure set for the profile
- [ ] Look of the 3D room in the Stone-and-iron style (the table is still the original wood)

## Skins, coins, shop, achievements (after accounts)

- [ ] Skins for dice and for game characters
- [ ] A shop to spend them: the Mensch figures can be bought (supabase/shop.sql); still to open: the other games' figures and the colours (the prices shown are placeholders; the database must then accept colours above 11 and avatars above 31)
- [ ] Achievements

## Phone overhaul (later, not now)

- [ ] Phone view for the games still in 3D on phones: Crocodoc (Stadtgold and Hoppelstumpf are not offered on phones)
- [ ] Fixed rules for responsive layouts, then go over every screen of every game

## To do

- [ ] Mensch ärgere dich nicht: play a game on the 6er board on the deployed site (look, safe fields, player bar with six) (Mark)
- [ ] Orakel: play a whole game on the deployed site (Mark)
- [ ] Crocodoc: test on a phone (lobby, top-left plate, win screen) and with 6 players
- [ ] Crocodoc: unlock the locked profile figures (Bär, Löwe, Hai, Dino) once the shop is there; own figures for the bear
- [ ] Farbblitz: try the sound panel (music and effects) and the quick end when only bots are left (Mark)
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
- [ ] Volleyball in first person (needs physics: Rapier, already used for the dice; the host must decide the ball so everyone sees the same)
