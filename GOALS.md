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
- [x] Patch notes (`scripts/patchlog.mjs`, every line marked Fix / Neu / Überarbeitung), this file
- [x] Stadtgold: buildings on the narrow and shallow corner lots cut to their lot instead of squeezed, windows on back and side walls
- [x] Stadtgold: café tables, chairs and parasols on the pavement in front of the facades (they were cut off by the house row)
- [x] Stadtgold: board export in about 10 seconds (was 25 minutes)
- [x] Stadtgold: corner lots checked from the side (1, 9, 11, 19, 21, 29, 31, 39): whole buildings, nothing pressed into the main building (Freyung, Neubaugasse, Kärntner Straße)
- [x] Stadtgold: Varieté drum free on the right, bank clear of the start arch, cranes stay over their own lot, tower roofs without overlapping parts, Dom roof without floating tiles
- [x] Stadtgold: smooth piggy bank, owner's seal and rope flat so figures walk over them
- [x] Stadtgold: Handelskai river no longer flickers, police flag by the entrance instead of over the roof, no printed corner words peeking out under Start / camp / police
- [x] Stadtgold: corners (police, Start, camp, jail) stand on the board instead of floating over it, Landstraßer Hauptstraße has its mansard roof under the dormers again, no gold roof band on the Dom, no gold flag sticking into it
- [x] Stadtgold: buildings stay solid when the camera comes near (no more fading), nothing floats at the Varieté or on the loft roof, market stalls and café tables move as one piece, parasols above the guests' heads
- [x] Stadtgold: on Zufall / Gemeinschaft the camera glides to the deck, you tap to pull the card, then it glides back to your figure
- [x] Orakel: trick-taking card game for 3–6 (bids in turn, the bids may never add up to the round, always the full game), bots, star-map lobby with sky signs, score table, own loading screen
- [x] Orakel: round stone star tower from Blender (arched window with the floating orb, candles, star and sun banners, slate table, high-backed chairs)
- [x] Loading screen for every game; Mensch waits for the bot's piece before "Du bist dran"
- [x] Stadtgold on a phone: hand button and street list sit above the turn panel, the list and the hand open as bottom sheets, banners below the top bar, drawn card fits the screen

## To do

- [ ] Orakel: illustrated card art (placeholder cards with number and suit sign until then)
- [ ] Orakel: play a whole game on the deployed site, desktop and phone (Mark)
- [ ] Stadtgold: check the new buildings, roofs and plaster in the game (Mark)
- [ ] Check every game on a phone (375–390 px) and with 7–8 players (Mark, on the deployed site)

## To fix

- [ ] Stadtgold: figures sinking into the board while moving (snake raised a little): check in the game (Mark)
- [ ] Stadtgold: owner's seal and rope are flat now: check that figures walk over them (Mark)
- [ ] Stadtgold: say which cards showed text coming out, if it is not the printed corner words fixed in v1.9.0 (Mark)
- [ ] Download size of `board.glb` (2.2 MB, Draco) grew with the detail; keep an eye on load time on mobile
