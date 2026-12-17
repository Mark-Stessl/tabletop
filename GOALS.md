<!-- built by scripts/pages.mjs from docs/notes/GOALS.md – edit that file, not this one -->

# Goals

<p align="center"><img src="docs/pages/goals.svg" width="100%" alt="The Workbench: what Tabletop is building next"></p>

<p align="center"><b>The goal:</b> board and card games in 3D that friends play together online in the browser, each in its own room with its own look, smooth enough to play every day. All games and looks are our own.</p>

<p align="center"><img src="docs/pages/progress.svg" width="100%" alt="37 done, 22 open"></p>

<p align="center"><a href="DONE.md">Done and learned</a> · <a href="PATCHNOTES.md">Patch notes</a></p>

<p><img src="docs/pages/goals-profile-page.svg" width="100%" alt="Profile page"></p>

- [ ] Try the new profile (inventory layout) on the deployed site: figure, colour, name, locked things, gear menu (Mark)
- [ ] Fill the empty slots: title, dice, game figure, card backs
- [ ] A colour picker for the profile
- [ ] Show the avatar to other players in all six lobbies, and give them their favourite colour where it is free (after the profile page)

<p><img src="docs/pages/goals-skins-coins-shop-achievements-after-accounts.svg" width="100%" alt="Skins, coins, shop, achievements (after accounts)"></p>

- [ ] Skins for dice and for game characters
- [ ] A shop to spend them: buy locked avatars and colours (the prices shown are placeholders; the database must then accept colours above 11 and avatars above 31)
- [ ] Achievements
- [ ] Coins and unlocked things are decided on the server side, so they cannot be faked

<p><img src="docs/pages/goals-phone-overhaul-later-not-now.svg" width="100%" alt="Phone overhaul (later, not now)"></p>

- [ ] No 3D rooms on phones: only the middle of the table (card pile and what is played) on a dark background, like the Uno video game; do this for most games
- [ ] Fixed rules for responsive layouts, then go over every screen of every game
- [ ] Games that still show 3D on a phone get lighter models and load fast (heaviest: Stadtgold city ~518k triangles and `board.glb` 2.2 MB, Hoppelstumpf `hp_tops` 133k triangles; Blender preview first)

<p><img src="docs/pages/goals-to-do.svg" width="100%" alt="To do"></p>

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

<p><img src="docs/pages/goals-ideas.svg" width="100%" alt="Ideas"></p>

- [ ] Hoppelstumpf map "Hängebrücken" (concept 5): Mark likes it too, kept for later

<p><img src="docs/pages/goals-new-games.svg" width="100%" alt="Next on the table?"></p>

<table>
<tr>
<td width="33%" align="center"><img src="docs/pages/idea-1.svg" width="150" alt=""><br><b>Snake</b></td>
<td width="33%" align="center"><img src="docs/pages/idea-2.svg" width="150" alt=""><br><b>Reise nach Jerusalem</b></td>
<td width="33%" align="center"><img src="docs/pages/idea-3.svg" width="150" alt=""><br><b>Das Spiel des Lebens</b></td>
</tr>
<tr>
<td width="33%" align="center"><img src="docs/pages/idea-4.svg" width="150" alt=""><br><b>3D chess</b></td>
<td width="33%" align="center"><img src="docs/pages/idea-5.svg" width="150" alt=""><br><b>Exploding Kittens</b></td>
<td width="33%" align="center"><img src="docs/pages/idea-1.svg" width="150" alt=""><br><b>Risiko</b></td>
</tr>
<tr>
<td width="33%" align="center"><img src="docs/pages/idea-2.svg" width="150" alt=""><br><b>Malefiz</b></td>
<td width="33%" align="center"><img src="docs/pages/idea-3.svg" width="150" alt=""><br><b>Lambs and Tigers</b></td>
<td width="33%" align="center"><img src="docs/pages/idea-4.svg" width="150" alt=""><br><b>Volleyball in first person</b></td>
</tr>
<tr>
<td width="33%" align="center"><img src="docs/pages/idea-5.svg" width="150" alt=""><br><b>Affenalarm</b></td>
<td width="33%" align="center"><img src="docs/pages/idea-1.svg" width="150" alt=""><br><b>Schiffe versenken</b></td>
</tr>
</table>
