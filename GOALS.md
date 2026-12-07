# Goals

What Tabletop is for, what is done, what is next, what is broken. Keep it current: tick things off and
add new ones with every patch. Changes: [PATCHNOTES.md](PATCHNOTES.md).

**The goal:** board and card games in 3D that friends play together online in the browser, each in its own
room with its own look, smooth enough to play every day. All games and looks are our own.

## Finished

- [x] Site on GitHub Pages, online rooms over Supabase Realtime (end-to-end encrypted, reload-safe, bots)
- [x] Mensch ärgere dich nicht: wooden board in an attic
- [x] Farbblitz: colour card game at a round living-room table (felt, wood grain, animated piles)
- [x] Hoppelstumpf: rabbit race up a tree stump, cartoon and realistic look switchable in the lobby
- [x] Stadtgold: full rules (buy, build, rent, trade, auction, mortgage, cards, jail) with bots
- [x] Stadtgold: 3D city board from Blender, Vienna street names, stations Westbahnhof, Hütteldorf, Handelskai, Wien Hauptbahnhof
- [x] Stadtgold: walking figures, character camera that keeps up, shared dice tray (also for the roll for who starts)
- [x] Stadtgold: art-deco event cards, deeds, banker's tray, turn announcements
- [x] Stadtgold: every street and station its own Austrian building (café, Gemeindebau, opera, Dom, stations …), tiled roofs, plaster grain
- [x] Stadtgold: city towers with modelled facade detail (sills, lintels, mullions, shop signs)
- [x] Patch notes (`scripts/patchlog.mjs`), this file

## To do

- [ ] Stadtgold: check the new buildings, roofs and plaster in the game (Mark)
- [ ] Stadtgold: the terraces, café tables and market stalls in front of the street buildings are cut off (the houses stand there); find a place for them
- [ ] Stadtgold: buildings on the half-size corner lots look squeezed; give them their own narrower designs
- [ ] Stadtgold: Viennese old-town blocks (dormers, mansards) in the city's outer ring instead of only towers — preview first
- [ ] Stadtgold: real baked textures for the city instead of shader patterns
- [ ] Check every game on a phone (375–390 px) and with 7–8 players

## To fix

- [ ] Stadtgold board export takes about 25 minutes since the facade detail; make it faster (fewer bmesh calls)
- [ ] Download size of `board.glb` grew with the detail; keep an eye on load time on mobile
