# Done and learned

Everything finished from [GOALS.md](GOALS.md), in short: what was built, what we learned from it, and
which mistakes happened, why, and how they were fixed. Open work stays in GOALS.md; every change is in
[PATCHNOTES.md](PATCHNOTES.md).

## What is done
- **Friends, player cards and titles** (2027-01-02): `supabase/friends.sql` decides everything (requests, codes, invitations, records, titles) and tells open pages over a private channel; `net/friends.ts` and `ui/friends/` show it, and stay hidden where the database does not know it. A right-click on a name opens the player card, also in the games that are pages of their own.
- **Patch notes on the site** (2027-01-02): `News.tsx` shows one patch a day, once the day is over; `scripts/patchdays.mjs` puts the day together at build time, so nothing is bundled by hand any more.
- **Zinnenwacht: pick your house** (2027-01-02): free houses or a bot’s (`zwHouse`), a log fire that crackles (`client/src/scene/zinnen/fire.js`); Space rolls again everywhere (the closed Esc menu no longer counts as a dialog); a workflow keeps Supabase awake (`.github/workflows/keep-awake.yml`).
- **Ei-Alarm opens smoothly** (2027-01-02): no Schnappalarm scene behind its lobby any more; the barn (`client/src/ui/eialarm/nest.ts`) is built in small steps while the menu is open and kept for the next visit, shaders are ready before they show, and the picture gets a little coarser by itself below 50 fps.

- **Ei-Alarm (2027-01-02)** (`client/src/ui/eialarm/`, rules in `packages/shared/src/crocodoc` with `pegs`): push corn into the nest box without waking Hildegard; lobby on a lit board, rulebook, camera flight from the lobby to the table (`RIDE` in `stage.ts`), a golden egg now and then (`GOLD_ONE_IN`), seven avatars. Dice shed a little more again (`PIECES`, `AIRY`, `SMOKE` in `scene/dice/debris.ts`)
- **Menu behind Esc, in every game (2027-01-02)** (`client/src/ui/EscMenu.tsx`, `client/public/screen.js`): sound, picture (full screen, graphics, calmer motion), keys, room with link, rules and leaving, in the colours of the game
- **Airship camera (2027-01-02)**: in the Wolkenkurbel every camera move runs on a spring (`cameraRun` in `public/wolkenkurbel/game.js`), on the ship it leans in to the throw and the walking figure and turns only so far. `cameraRest` waits until the picture stands before fields get their buttons. The hand is fully visible. The pieces of a start throw come from behind the die.
- **Start throws in 3D (2027-01-02)**: whoever wears a dice skin throws the real 3D die for who begins, in all six games with that page (`ui/profile/solidDie.ts` draws it over the folded cube and copies its motion). The plain dice got tight corners. The profile no longer jumps when a die is picked.
- **Finishing round (2027-01-02)**: far fewer dice pieces, none while the die is held; the dice menu wipes from one skin to the next (`coat.ts`, clip planes). Flutwacht harbour: the die falls into the basin (`BASIN` in `harbour/plan.ts`), rings show where a boat can go (`scene/Targets.tsx`). Play again in Flutwacht and Stadtgold (new table per match key). Full screen button (`ui/FullScreen.tsx`; the page games have their own in their bars). Sound settings live in the account (`user_metadata.sound`). Nobody can touch the table while somebody loads (`ui/Waiting.tsx`). Learned: water as one convex hull keeps a die spinning, crossed boxes do not.
- **Wolkenkurbel, second map (2027-01-02)**: the Sternenfähre, an airship with four decks. Same fields and rules. The host picks the map in the lobby (two pictures), the background fades along; the ship is only built once it is picked (`public/wolkenkurbel/ship.js`, `garde.glb`).
- Nine dice redesigned (all but Sternenglas): real surfaces and parts (`scene/dice/kit.ts`), and pieces with physics that break off and stay lying (`debris.ts`; it looks at the scene from above to know the ground). The pictures in `client/public/dice` are baked. Learned: next to a small tray the ground falls away, so never take the lowest height around a die.
- Five new dice skins (6–10): Lebkuchen, Knopfstoff, Frosteis, Goldriss, Uhrwerk. A throw can now end on a real thing (gingerbread, jeans, plate) and a clock with turning hands. The profile shows dice sorted by rarity (`DICE_SHOWN`); a new die also needs its row in `shop_items`.
- New link preview picture (`client/public/og-v3.png`) made of real game shots. Give it a new file name on every change, or messengers keep showing the old one.
- Hoppelstumpf: rabbits come up clear of the stairs on every map; the clover no longer flickers. Learned: its leaves had sides standing up in the middle, right on top of each other.
- Hoppelstumpf: wider table with a wooden tray for the cards; every rabbit starts through a hole to the foot of the stairs; first choose a rabbit, then its space (Q, W, E); the lily pads fold down like the lids of the stump.
- Hoppelstumpf: every team waits two by two in its own corner of the table, the cards lie at the right; both are drawn once for all three maps (`scene/hoppel/start.ts`).
- Hoppelstumpf polish: traps are fully secret until they snap shut and never throw a rabbit off the path; calm water, lily pads that lie on the water and sink into a whirl, clover without base and blossoms; trapper's ears fixed; the podium keeps moving; larger player panel, wooden sound panel.
- The Bachlauf of Hoppelstumpf is built in code like the Schlucht (`scene/hoppel/brook.ts`, shared parts in `parts.ts`), with lily pads that fold open over a whirl; name plates light up at the table in Zinnenwacht and its die stays where it lands. Learned: thin leaves turn black when they stand up under the lamp, so they get a little light of their own
- A bought avatar cracks and bursts open to drums, each rarity with its own length; colours, dice and the welcome gift have their own sound. Learned: a canvas pays for its first drawing, so the whole show is drawn once while the figure is only looked at
- Five dice skins for Flutwacht, Stadtgold and Wolkenkurbel, each game can keep its own die; Sternenglas is the welcome gift for every account
- Eight Flutwacht avatars from the sea chart and eight for Glutruine (dragons, gold, torch, egg)
- Lobbies: the way back and the host badge sit inside every card, sharp pictures of the real tables behind them, four-letter room codes, one online dot for all
- Stadtgold and Orakel lobbies show the profile avatar at the name, like all the other games
- Orakel lobby with three tarot cards, Donnerbalken lobby with hanging wooden signs
- Twelve avatars for Die zersplitterte Krone: the six rulers and six own signs
- Every game: a bot plays for a player who is gone for 45 seconds, at normal pace, until they are back
- Seeschlacht and Die zersplitterte Krone played through online with a friend
- Main menu: swiping through the games with the mouse, sharp pictures of every table
- Eichhörnchenalarm played online with friends; a pull goes on when the host comes back

**Wolkenkurbel**
- Our own take on Snake: a race over four floating islands for 2–6 players with bots, 100 fields, cards, a die thrown by hand, a balloon lobby, a winner page and a rulebook. Learned: a page inside a frame has its own number arrays, which the three.js of the app does not know; every step of a turn is played inside a guard, so one mistake never stops the table

**Die zersplitterte Krone**
- A war for a broken crown with six peoples, two maps, fights to watch, bots, coins and a rulebook. Learned: a new map is built in one go and stops the page for over a second, so a picture taken at the first moment covers it; a camera that sees far needs a near plane that is not too near, or thin faces flicker.
- Day and night, places to visit on other players’ turns, smooth camera flights, a loading picture on the way into the lobby

**Glutruine**
- First called Drachenhort. A wobbly ruin with own pieces, name and physics; pulled with the mouse, two ways to play, 2–6 players with bots. Learned: measure the physics without a browser before tuning bots by eye; only what drops may count as a collapse, or a half-pulled stone ends the game.
- A castle yard at night around the ruin: steps, wall and towers, moon and shooting stars
- A dragon chest holds the open haul; what is hidden in the stones has its own sound
- Turning a piece freely while pulling it; the dragon only guards the treasure hunt, Klassisch is played without it

**Donnerbalken**
- A card game at a castle tournament for 2–4 players with bots: rent out four outhouses, clean and extend them; painted tavern, card and house art, a rule book
- The player on turn shows as a ghost hand at the table; every house can be looked at from close by
- Long games with real players also pay the losers a few coins

**Zinnenwacht**
- Played with friends online, the 3D room in the stone-and-iron look, eight profile avatars

**Eichhörnchenalarm**
- Pulling branches from an oak with real physics for 2–6 players, tried online with friends
- The host’s tab runs the physics: closed during a pull, the match waits for it to come back
- Coins for finished matches, music and sounds

**Schnappalarm**
- First called Crocodoc (v1.56). Press teeth for 2–6 players with bots, elimination until one is left, today with Lumo, Kora, the bear and Glimm; an underwater cabin as the table, water-glass look with bubbles, win screen with ripples, coins by place

**Seeschlacht**
- Sinking ships for two from a command bridge at night: own ship models, pegs that drop into the boards, damage on hit ships, a bot in three strengths
- The lobby lies in front of the calm command room

**Flutwacht**
- Before: Mensch ärgere dich nicht. Sea chart as the main board, a harbour town as the second one, action buoys and a quick game, boats that sail the way they travel
- For up to six: hexagon board, safe fields four after each start, lila and orange (v1.52.0)
- Wooden board in an attic; "Du bist dran" waits for the bot's piece and sits above the board.

**Farbblitz**
- Colour card game at a round living-room table (felt, wood grain, animated piles); little figures of the players at the table (desktop) that react to +4 and wins; the last card is announced by itself.
- The sound panel and the quick end when only bots are left, tried by Mark

**Hoppelstumpf**
- Rabbit race up a tree stump (cartoon look; the realistic one is archived in archive/hoppel-real); your turn waits for the rabbit.
- Second map "Bachlauf": a stream to the carrot, picked by the host in the lobby; played to the very end and confirmed by Mark
- Checked by Mark (2026-12-14): the Bachlauf map plays well on the deployed site, and there is enough space with 8 players
- The goal at the Bachlauf is a lucky clover, with four clover avatars to match
- ✅ Third map "Schlucht": rocks in a river, joined by hanging bridges with trapdoors, up to the acorn in its nest beside the waterfall

**Stadtgold**
- Full rules (buy, build, rent, trade, auction, mortgage, cards, jail) with bots.
- 3D city board from Blender with Vienna streets and the stations Westbahnhof, Hütteldorf, Handelskai, Wien Hauptbahnhof.
- Every street its own Austrian building (café, Gemeindebau, opera, Dom …), towers with modelled facades, tiled roofs, plaster grain, café tables and parasols on the pavement.
- Figures no longer sink into the board while moving (checked in the game).
- Walking figures with a follow camera, shared dice tray, art-deco cards, deeds, banker's tray, the camera glides to the card deck on Zufall / Gemeinschaft.
- Phone layout: compact player strip, bottom sheets for hand and streets, camera can't leave the house.
- Board export in about 10 seconds (was 25 minutes).
- New buildings, roofs and plaster checked by Mark in the game (2026-12-13).
- Checked by Mark on the deployed site (2026-12-08): figures walk over the flat owner's seals and ropes; no card text sticks out any more.

**Orakel**
- Rules engine with bots for 3–6 players, always the full game; round 1 is blind; the last bidder must bid at least the missing tricks.
- Round stone star tower from Blender (arched window with the floating orb, candles, banners, slate table, chairs per seat).
- Candle-circle lobby with the twelve zodiac signs (a candle lights up for each player), celestial-glass HUD, buttons and toasts, trump sigil and trump-marked cards, a clear "my turn" glow, trump card lying on the deck.
- Every card illustrated, the yellow Sonne suit redrawn in the full 2:3 card shape (2026-12-08); cards in the trick lie bigger and face you.
- Checked by Mark on the deployed site (2026-12-08): the blind first round, the dealer's bid minimum and the candle lobby work.
- New Z and Narr art (2026-12-09), no coloured rim over it; the trump mark on hand cards is a gold tab at the top. Checked on the deployed site: illustrated cards in the hand, in the trick, the trump card on the deck and the rules row all show the new art.
- Orakel look (v1.50): brass-and-stars plates and lobby, one score plate, cards dealt from the deck, the oracle's verdict after each round. Mistakes fixed: two turn displays at once (only the hanging plaque now), rules button misplaced twice (ask when a position is unclear), mixed star rules for bids.
- Orakel: a star wheel shows who deals first; bigger hand cards that lean towards the mouse.
- Orakel, elements and sky signs (2026-12-29): every card acts like its element on the table, every second round has a sign that changes one rule, 10 rounds in a room, an opening draw instead of the star wheel, a rule book with five pages. Mistake fixed: the copy of a hand card that melts into the 3D card could be made twice and then hung over the table for good; it now goes with its card.

**Platform**
- Site on GitHub Pages; online rooms over Supabase Realtime, end-to-end encrypted, survive a reload, bots fill seats.
- A loading screen for every game that stays up until the 3D table is really drawn.
- Patch notes with a script (`scripts/patchlog.mjs`, every line marked Fix / Neu / Überarbeitung) and GOALS.md; the script also lists the open goals a change may have finished (`scripts/goals.mjs`).
- Tailwind v4: all screens moved over step by step (v1.39.x), old CSS shrunk from ~13,600 to ~8,800 lines; new UI uses Tailwind utilities only.
- In-game overhaul (v1.41–v1.49) for all five games: a clear turn display with the action button in one place, staged game-over screens with confetti, one turning close button everywhere.
- Room safety: guests only accept the real host, and empty connections cannot block a room (client/src/net/attack.test.ts)
- Flat phone view instead of 3D rooms for Farbblitz, Orakel and Flutwacht: own colour world per game, no overlapping elements up to the maximum player count, hopping pieces and a flickable die in Flutwacht; Stadtgold and Hoppelstumpf are not offered on phones. Learned: test every screen with the maximum number of players and trust phone screenshots over the desktop emulation of dragging.
- Every button that stands on its own sinks and clicks (`ui/keyPress.ts`); "Von oben" has its own pressed look per game (Hoppelstumpf: a tree crown, Flutwacht: walnut with pegs).
- “Quellen & Lizenzen” on the home page lists every source with its full licence text

**Profile and coins**
- Profile page as an inventory: 45 avatars for all six games, all Stadtgold characters and Orakel card portraits among them and 27 colours; the animals and eight colours are free, locked ones can be looked at with their price
- A colour picker on the profile page
- The shop is open: every figure and every colour that is not free can be bought with coins. Learned: a figure keeps its number for good, purchases point to it
- Coins: every finished match pays by place and length to signed-in players, shown at the end and in the profile; the amount is worked out in the database (needs supabase/accounts.sql run again)
- Accounts: optional Google sign-in with a profile name, sign-out and account deletion, row level security (supabase/accounts.sql); switched on and working on the deployed site
- Account safety: tried the usual attacks on the live site (strangers reading or changing data, other sign-up ways, forged tokens, redirects elsewhere); all refused. Sign-in codes work once, "Abmelden" ends the session everywhere; no passwords, so nothing to reset

## What we learned

- **Every new database table** needs row level security before it ships, and the browser is never trusted (supabase/accounts.sql shows how).
- **Ask before big things.** Redesigns, new looks and new games go faster when the plan and a preview (Blender render or a sketch of the options) are agreed first.
- **Animation decides the turn.** A turn may only start once everything before it has visibly finished (the bot's piece walked, the die landed, the rabbit hopped, the trick was swept). Bots wait for the same animation time (`animTime`, `busyUntil`), the HUD waits for its event queue.
- **Blender to game:** glTF export carries no materials, so every mesh is named `<part>_<kind>` and the game picks the material from the kind. Vertex colours carry the colour and the baked shading.
- **Fixed random seeds** keep the city's layout stable (`Random(7)`); new detail code needs its own random stream, or the towers move and the colliders no longer match.
- **Speed in Blender:** build primitives from cached templates; calling `bmesh.ops.create_*` on huge meshes made the export take 25 minutes.
- **Phones first-class:** every screen needs its own phone layout check (strip instead of table, bottom sheets, camera limits).
- **Hidden information stays on the host.** Each player gets their own view (`viewFor`, `eventsFor`), so nobody's browser ever has other hands.
- **Editing files:** shell one-liners break `\n` inside strings, and most files are CRLF; use the edit tool or a small script that keeps the line endings.

## What we learned from each game

**Stadtgold**
- A 3D city gets slow to build fast: reuse cached shapes (the export went from 25 minutes to about 10 seconds).
- Fit a building to its lot by cutting it at the border, not by squeezing it, and look at the corner lots from the side.
- Money and rent are shown only once the figure has arrived, or the result spoils the walk.

**Flutwacht**
- The physics floor matters: the hexagon board as one hull let the die spin on the spot (133 of 300 throws); three simple boxes brought it to 0.
- Once a die is thrown or lies still, nothing may touch it: no nudge and no value prepared for the next turn.
- Measure a physics bug over hundreds of throws on the exact board before calling it fixed.

**Farbblitz**
- Arms and hands of the table figures must share one axis; fixing the gap between them piece by piece took eight patches.
- Call "Farbblitz!" only when exactly one card is left.

**Hoppelstumpf**
- Blender shows both sides of a face, the browser only one: check new models with backface culling, or water simply vanishes.
- Look at the game from every seat: far rabbits need their own camera, hops and waiting places.
- Walking paths have to go round whatever a new map puts in the way (the mill on Bachlauf).
- The realistic look did not stay; the cartoon one did. Its design is kept in archive/hoppel-real.

**Orakel**
- One turn display is enough; two at once confuse.
- A new house rule (only the last bidder has a minimum bid) needs its own test.
- Draw card art in the card's real shape from the start.

**Donnerbalken**
- Things that must be read (the room code) need contrast: cream tiles on a cream panel disappear.
- Outlines drawn as shadows get cut off at the edge of a scrolling list; leave a little space below the last row.

## Mistakes, why they happened, how we fixed them

| Mistake | Why | Fix |
|---|---|---|
| Stadtgold export took 25 minutes | primitives were created straight into the big builder meshes | cached templates, now about 10 seconds |
| Buildings squeezed or pressed into each other on narrow and corner lots | buildings were scaled to the lot instead of cut | cut buildings at the lot border, checked every corner lot from the side |
| Parts floating or sticking into others (Dom tiles, Varieté lights, police flag, cranes, roof gear) | details placed in absolute positions that didn't follow the building | placed relative to their own building and lot, preview renders before shipping |
| Windows invisible | glass sat inside the wall | glass in front of the wall (`y -0.0015`) |
| Rotated gable roofs wrong | width and depth not swapped | swap them when rotating |
| Lettering unreadable | text on the facade between windows | big letters on their own sign board |
| Handelskai river flickered | two surfaces at the same height (z-fighting) | river raised and kept on its lot |
| Figures sank into the board / walked through seal and rope | path height and flat props not matched | walk height raised, seal and rope laid flat |
| Buildings faded when the camera came near | a fade meant for clear sight was too eager | buildings stay solid |
| Camera zoomed out while following a figure; phone could zoom outside the house | no guard while tracking; zoom limits only for desktop | `tracking` guard in `SgCamera.tsx`, phone zoom limited to the room |
| "Du bist dran" while the bot's piece was still moving; bot dice overlapped | the turn started when the state changed, not when the animation ended | turns and bots wait for the animations to finish |
| Shared dice tray vanished before everyone saw the throw | the tray closed on a timer | it stays until every throw was seen (`eventsSeq` / `seenSeq`) |
| GOALS.md still said Tailwind was open long after it was done | goals were only updated by hand, when someone thought of it | `patchlog.mjs` prints the open goals after every patch note |
| Stadtgold hand header rebuilt although only the top banner should go | changed more than asked | change only what was asked |
| New button and scrollbar looks only on some screens | the change was made where it was noticed | change every instance of an element |
| Hoppelstumpf turn plate covered rabbits; far rabbits slow and floaty | camera and hop timing were not checked for the far side | camera view offset, flat leaps and a burrow for far seats |
| Orakel: the first bidder couldn't bid 0 | the old "may not add up" rule disabled one bid | replaced by Mark's rule: only the last bidder has a minimum, everyone else may bid 0 (tested) |
| Hoppelstumpf leaf crown showed as a tiny bush in the corner | `.leave-btn svg` fixes every icon at 18px and beat the utilities | `!` on the crown's size; check for element selectors before adding an svg to a button |
| "Von oben" turned white on hover | the red hover ground was deleted together with the armed one | hover rules restored |
| Orakel phone strip showed the wrong numbers | a `:first-of-type` selector hit the wrong span | own classes `.or-score__bid` / `.or-score__of` |
| A docs edit failed halfway | the file had CRLF line endings, the edit assumed LF | edit scripts normalise line endings and write them back the same way |
