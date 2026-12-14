# Goals

What Tabletop is for, what is done, what is next, what is broken. Keep it current: move finished things to DONE.md and
add new ones with every patch.
A new game goes into the README game table (`scripts/readme.mjs`) and gets its own section here; whatever is
not right yet is added as an open point, and finished points and game ideas are removed. Bigger work (an overhaul, a new look) gets its own section here, split into points.
`node scripts/goals.mjs <game>` lists the open goals a change may have finished; `patchlog.mjs` runs it by itself. Changes: [PATCHNOTES.md](PATCHNOTES.md).

**The goal:** board and card games in 3D that friends play together online in the browser, each in its own
room with its own look, smooth enough to play every day. All games and looks are our own.

Finished work, what we learned and which mistakes we fixed: [DONE.md](DONE.md). When something here is done, move it there.

## General

- [ ] Phone performance: lighter models for phones (Blender preview first). Heaviest meshes: Hoppelstumpf `hp_tops` 133k triangles (stump tops), Stadtgold city mesh ~518k triangles; both are drawn again into the shadow map

## Accounts (next)

- [ ] Google sign-in is built: switch it on once (steps in supabase/README.md), then sign in, rename, sign out and delete on the deployed site (Mark)
- [ ] Everything stored for an account is safe: row level security on every table, nothing secret in the client, the database never trusts what the browser claims
- [ ] Sign-in links and tokens work only once; a session ends for good on sign-out (and on password reset, should passwords ever be added)

## Skins, coins, shop, achievements (after accounts)

- [ ] Skins for dice and for game characters
- [ ] Coins players can collect
- [ ] A shop to spend them
- [ ] Achievements
- [ ] Coins and unlocked things are decided on the server side, so they cannot be faked

## Phone overhaul (later, not now)

- [ ] No 3D rooms on phones: only the middle of the table (card pile and what is played) on a dark background, like the Uno video game; do this for most games
- [ ] Fixed rules for responsive layouts, then go over every screen of every game

## To do

- [ ] Mensch ärgere dich nicht: play a game on the 6er board on the deployed site, desktop and phone (look, safe fields, player bar with six) (Mark)
- [ ] Orakel: play a whole game on the deployed site, desktop and phone (Mark)
- [ ] Check every game on a real phone (375–390 px: top bars, name plates, Stadtgold lobby, game picker first on the start page) and with 7–8 players (Mark, on the deployed site)

## To fix

- [ ] Download size of `board.glb` (2.2 MB, Draco) grew with the detail; keep an eye on load time on mobile

## Ideas

- [ ] Hoppelstumpf map "Bachlauf": play a game on the deployed site, desktop and phone (look, lily pads and whirls, start places) (Mark)
- [ ] Hoppelstumpf map "Hängebrücken" (concept 5): Mark likes it too, kept for later

## New game ideas

- [ ] Snake
- [ ] Reise nach Jerusalem
- [ ] Das Spiel des Lebens
- [ ] 3D chess
- [ ] Exploding Kittens
- [ ] Risiko
- [ ] Malefiz
