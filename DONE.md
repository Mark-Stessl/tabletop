<!-- built by scripts/pages.mjs from docs/notes/DONE.md – edit that file, not this one -->

# Done and learned

<p align="center"><img src="docs/pages/done.svg" width="100%" alt="The Trophy Room: everything finished and what it taught us"></p>

<p align="center"><a href="#games">Game by game</a> · <a href="#lessons">What we learned</a> · <a href="#mistakes">Mistakes we fixed</a> &nbsp;|&nbsp; <a href="GOALS.md">Goals</a> · <a href="PATCHNOTES.md">Patch notes</a></p>

<p align="center"><img src="docs/pages/done-shelf.svg" width="100%" alt="On the shelf: Wolkenkurbel (1), Die zersplitterte Krone (2), Glutruine (4), Donnerbalken (3), Zinnenwacht (1), Eichhörnchenalarm (3), Schnappalarm (1), Seeschlacht (2), Flutwacht (3), Farbblitz (2), Hoppelstumpf (4), Stadtgold (9), Orakel (8), Platform (9), Profile and coins (5)"></p>

<a name="games"></a>

<p><img src="docs/pages/done-games.svg" width="100%" alt="Game by game"></p>

<table><tr><td>
<details>
<summary><a name="done-lately"><img align="middle" src="docs/pages/done-lately.svg" width="96%" alt="Lately"></a></summary>

- ✅ Lobbies: the way back and the host badge sit inside every card, sharp pictures of the real tables behind them, four-letter room codes, one online dot for all
- ✅ Orakel lobby with three tarot cards, Donnerbalken lobby with hanging wooden signs
- ✅ Twelve avatars for Die zersplitterte Krone: the six rulers and six own signs
- ✅ Every game: a bot plays for a player who is gone for 45 seconds, at normal pace, until they are back
- ✅ Seeschlacht and Die zersplitterte Krone played through online with a friend
- ✅ Main menu: swiping through the games with the mouse, sharp pictures of every table
- ✅ Eichhörnchenalarm played online with friends; a pull goes on when the host comes back

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-wolkenkurbel"><img align="middle" src="docs/pages/done-wolkenkurbel.svg" width="96%" alt="Wolkenkurbel"></a></summary>

- ✅ Our own take on Snake: a race over four floating islands for 2–6 players with bots, 100 fields, cards, a die thrown by hand, a balloon lobby, a winner page and a rulebook.

**What it taught us**

- 🎲 A page inside a frame has its own number arrays, which the three.js of the app does not know; every step of a turn is played inside a guard, so one mistake never stops the table

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-die-zersplitterte-krone"><img align="middle" src="docs/pages/done-die-zersplitterte-krone.svg" width="96%" alt="Die zersplitterte Krone"></a></summary>

- ✅ A war for a broken crown with six peoples, two maps, fights to watch, bots, coins and a rulebook.
- ✅ Day and night, places to visit on other players’ turns, smooth camera flights, a loading picture on the way into the lobby

**What it taught us**

- 🎲 A new map is built in one go and stops the page for over a second, so a picture taken at the first moment covers it; a camera that sees far needs a near plane that is not too near, or thin faces flicker.

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-glutruine"><img align="middle" src="docs/pages/done-glutruine.svg" width="96%" alt="Glutruine"></a></summary>

- ✅ First called Drachenhort. A wobbly ruin with own pieces, name and physics; pulled with the mouse, two ways to play, 2–6 players with bots.
- ✅ A castle yard at night around the ruin: steps, wall and towers, moon and shooting stars
- ✅ A dragon chest holds the open haul; what is hidden in the stones has its own sound
- ✅ Turning a piece freely while pulling it; the dragon only guards the treasure hunt, Klassisch is played without it

**What it taught us**

- 🎲 Measure the physics without a browser before tuning bots by eye; only what drops may count as a collapse, or a half-pulled stone ends the game.

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-donnerbalken"><img align="middle" src="docs/pages/done-donnerbalken.svg" width="96%" alt="Donnerbalken"></a></summary>

- ✅ A card game at a castle tournament for 2–4 players with bots: rent out four outhouses, clean and extend them; painted tavern, card and house art, a rule book
- ✅ The player on turn shows as a ghost hand at the table; every house can be looked at from close by
- ✅ Long games with real players also pay the losers a few coins

**What it taught us**

- 🎲 Things that must be read (the room code) need contrast: cream tiles on a cream panel disappear.
- 🎲 Outlines drawn as shadows get cut off at the edge of a scrolling list; leave a little space below the last row.

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-zinnenwacht"><img align="middle" src="docs/pages/done-zinnenwacht.svg" width="96%" alt="Zinnenwacht"></a></summary>

- ✅ Played with friends online, the 3D room in the stone-and-iron look, eight profile avatars

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-eichh-rnchenalarm"><img align="middle" src="docs/pages/done-eichh-rnchenalarm.svg" width="96%" alt="Eichhörnchenalarm"></a></summary>

- ✅ Pulling branches from an oak with real physics for 2–6 players, tried online with friends
- ✅ The host’s tab runs the physics: closed during a pull, the match waits for it to come back
- ✅ Coins for finished matches, music and sounds

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-schnappalarm"><img align="middle" src="docs/pages/done-schnappalarm.svg" width="96%" alt="Schnappalarm"></a></summary>

- ✅ First called Crocodoc (v1.56). Press teeth for 2–6 players with bots, elimination until one is left, today with Lumo, Kora, the bear and Glimm; an underwater cabin as the table, water-glass look with bubbles, win screen with ripples, coins by place

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-seeschlacht"><img align="middle" src="docs/pages/done-seeschlacht.svg" width="96%" alt="Seeschlacht"></a></summary>

- ✅ Sinking ships for two from a command bridge at night: own ship models, pegs that drop into the boards, damage on hit ships, a bot in three strengths
- ✅ The lobby lies in front of the calm command room

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-flutwacht"><img align="middle" src="docs/pages/done-flutwacht.svg" width="96%" alt="Flutwacht"></a></summary>

- ✅ Before: Mensch ärgere dich nicht. Sea chart as the main board with the wooden board to choose, action buoys and a quick game, boats that sail the way they travel
- ✅ For up to six: hexagon board, safe fields four after each start, lila and orange (v1.52.0)
- ✅ Wooden board in an attic; "Du bist dran" waits for the bot's piece and sits above the board.

**What it taught us**

- 🎲 The physics floor matters: the hexagon board as one hull let the die spin on the spot (133 of 300 throws); three simple boxes brought it to 0.
- 🎲 Once a die is thrown or lies still, nothing may touch it: no nudge and no value prepared for the next turn.
- 🎲 Measure a physics bug over hundreds of throws on the exact board before calling it fixed.

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-farbblitz"><img align="middle" src="docs/pages/done-farbblitz.svg" width="96%" alt="Farbblitz"></a></summary>

- ✅ Colour card game at a round living-room table (felt, wood grain, animated piles); little figures of the players at the table (desktop) that react to +4 and wins; the last card is announced by itself.
- ✅ The sound panel and the quick end when only bots are left, tried by Mark

**What it taught us**

- 🎲 Arms and hands of the table figures must share one axis; fixing the gap between them piece by piece took eight patches.
- 🎲 Call "Farbblitz!" only when exactly one card is left.

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-hoppelstumpf"><img align="middle" src="docs/pages/done-hoppelstumpf.svg" width="96%" alt="Hoppelstumpf"></a></summary>

- ✅ Rabbit race up a tree stump (cartoon look; the realistic one is archived in archive/hoppel-real); your turn waits for the rabbit.
- ✅ Second map "Bachlauf": a stream to the carrot, picked by the host in the lobby; played to the very end and confirmed by Mark
- ✅ Checked by Mark (2026-12-14): the Bachlauf map plays well on the deployed site, and there is enough space with 8 players
- ✅ The goal at the Bachlauf is a lucky clover, with four clover avatars to match

**What it taught us**

- 🎲 Blender shows both sides of a face, the browser only one: check new models with backface culling, or water simply vanishes.
- 🎲 Look at the game from every seat: far rabbits need their own camera, hops and waiting places.
- 🎲 Walking paths have to go round whatever a new map puts in the way (the mill on Bachlauf).
- 🎲 The realistic look did not stay; the cartoon one did. Its design is kept in archive/hoppel-real.

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-stadtgold"><img align="middle" src="docs/pages/done-stadtgold.svg" width="96%" alt="Stadtgold"></a></summary>

- ✅ Full rules (buy, build, rent, trade, auction, mortgage, cards, jail) with bots.
- ✅ 3D city board from Blender with Vienna streets and the stations Westbahnhof, Hütteldorf, Handelskai, Wien Hauptbahnhof.
- ✅ Every street its own Austrian building (café, Gemeindebau, opera, Dom …), towers with modelled facades, tiled roofs, plaster grain, café tables and parasols on the pavement.
- ✅ Figures no longer sink into the board while moving (checked in the game).
- ✅ Walking figures with a follow camera, shared dice tray, art-deco cards, deeds, banker's tray, the camera glides to the card deck on Zufall / Gemeinschaft.
- ✅ Phone layout: compact player strip, bottom sheets for hand and streets, camera can't leave the house.
- ✅ Board export in about 10 seconds (was 25 minutes).
- ✅ New buildings, roofs and plaster checked by Mark in the game (2026-12-13).
- ✅ Checked by Mark on the deployed site (2026-12-08): figures walk over the flat owner's seals and ropes; no card text sticks out any more.

**What it taught us**

- 🎲 A 3D city gets slow to build fast: reuse cached shapes (the export went from 25 minutes to about 10 seconds).
- 🎲 Fit a building to its lot by cutting it at the border, not by squeezing it, and look at the corner lots from the side.
- 🎲 Money and rent are shown only once the figure has arrived, or the result spoils the walk.

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-orakel"><img align="middle" src="docs/pages/done-orakel.svg" width="96%" alt="Orakel"></a></summary>

- ✅ Rules engine with bots for 3–6 players, always the full game; round 1 is blind; the last bidder must bid at least the missing tricks.
- ✅ Round stone star tower from Blender (arched window with the floating orb, candles, banners, slate table, chairs per seat).
- ✅ Candle-circle lobby with the twelve zodiac signs (a candle lights up for each player), celestial-glass HUD, buttons and toasts, trump sigil and trump-marked cards, a clear "my turn" glow, trump card lying on the deck.
- ✅ Every card illustrated, the yellow Sonne suit redrawn in the full 2:3 card shape (2026-12-08); cards in the trick lie bigger and face you.
- ✅ Checked by Mark on the deployed site (2026-12-08): the blind first round, the dealer's bid minimum and the candle lobby work.
- ✅ New Z and Narr art (2026-12-09), no coloured rim over it; the trump mark on hand cards is a gold tab at the top. Checked on the deployed site: illustrated cards in the hand, in the trick, the trump card on the deck and the rules row all show the new art.
- ✅ Orakel look (v1.50): brass-and-stars plates and lobby, one score plate, cards dealt from the deck, the oracle's verdict after each round. Mistakes fixed: two turn displays at once (only the hanging plaque now), rules button misplaced twice (ask when a position is unclear), mixed star rules for bids.
- ✅ Orakel: a star wheel shows who deals first; bigger hand cards that lean towards the mouse.

**What it taught us**

- 🎲 One turn display is enough; two at once confuse.
- 🎲 A new house rule (only the last bidder has a minimum bid) needs its own test.
- 🎲 Draw card art in the card's real shape from the start.

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-platform"><img align="middle" src="docs/pages/done-platform.svg" width="96%" alt="Platform"></a></summary>

- ✅ Site on GitHub Pages; online rooms over Supabase Realtime, end-to-end encrypted, survive a reload, bots fill seats.
- ✅ A loading screen for every game that stays up until the 3D table is really drawn.
- ✅ Patch notes with a script (`scripts/patchlog.mjs`, every line marked Fix / Neu / Überarbeitung) and GOALS.md; the script also lists the open goals a change may have finished (`scripts/goals.mjs`).
- ✅ Tailwind v4: all screens moved over step by step (v1.39.x), old CSS shrunk from ~13,600 to ~8,800 lines; new UI uses Tailwind utilities only.
- ✅ In-game overhaul (v1.41–v1.49) for all five games: a clear turn display with the action button in one place, staged game-over screens with confetti, one turning close button everywhere.
- ✅ Room safety: guests only accept the real host, and empty connections cannot block a room (client/src/net/attack.test.ts)
- ✅ Flat phone view instead of 3D rooms for Farbblitz, Orakel and Flutwacht: own colour world per game, no overlapping elements up to the maximum player count, hopping pieces and a flickable die in Flutwacht; Stadtgold and Hoppelstumpf are not offered on phones.
- ✅ Every button that stands on its own sinks and clicks (`ui/keyPress.ts`); "Von oben" has its own pressed look per game (Hoppelstumpf: a tree crown, Flutwacht: walnut with pegs).
- ✅ “Quellen & Lizenzen” on the home page lists every source with its full licence text

**What it taught us**

- 🎲 Test every screen with the maximum number of players and trust phone screenshots over the desktop emulation of dragging.

</details>
</td></tr></table>

<table><tr><td>
<details>
<summary><a name="done-profile-and-coins"><img align="middle" src="docs/pages/done-profile-and-coins.svg" width="96%" alt="Profile and coins"></a></summary>

- ✅ Profile page as an inventory: 45 avatars for all six games, all Stadtgold characters and Orakel card portraits among them and 27 colours; the animals and eight colours are free, locked ones can be looked at with their price
- ✅ A colour picker on the profile page
- ✅ Coins: every finished match pays by place and length to signed-in players, shown at the end and in the profile; the amount is worked out in the database (needs supabase/accounts.sql run again)
- ✅ Accounts: optional Google sign-in with a profile name, sign-out and account deletion, row level security (supabase/accounts.sql); switched on and working on the deployed site
- ✅ Account safety: tried the usual attacks on the live site (strangers reading or changing data, other sign-up ways, forged tokens, redirects elsewhere); all refused. Sign-in codes work once, "Abmelden" ends the session everywhere; no passwords, so nothing to reset

</details>
</td></tr></table>

<a name="lessons"></a>

<p><img src="docs/pages/done-lessons.svg" width="100%" alt="What we learned"></p>

<table>
<tr>
<td width="33%" valign="top">💡 <b>Every new database table</b><br>needs row level security before it ships, and the browser is never trusted (supabase/accounts.sql shows how).</td>
<td width="33%" valign="top">💡 <b>Ask before big things</b><br>Redesigns, new looks and new games go faster when the plan and a preview (Blender render or a sketch of the options) are agreed first.</td>
<td width="33%" valign="top">💡 <b>Animation decides the turn</b><br>A turn may only start once everything before it has visibly finished (the bot's piece walked, the die landed, the rabbit hopped, the trick was swept). Bots wait for the same animation time (<code>animTime</code>, <code>busyUntil</code>), the HUD waits for its event queue.</td>
</tr>
<tr>
<td width="33%" valign="top">💡 <b>Blender to game</b><br>glTF export carries no materials, so every mesh is named <code>&lt;part&gt;_&lt;kind&gt;</code> and the game picks the material from the kind. Vertex colours carry the colour and the baked shading.</td>
<td width="33%" valign="top">💡 <b>Fixed random seeds</b><br>keep the city's layout stable (<code>Random(7)</code>); new detail code needs its own random stream, or the towers move and the colliders no longer match.</td>
<td width="33%" valign="top">💡 <b>Speed in Blender</b><br>build primitives from cached templates; calling <code>bmesh.ops.create_*</code> on huge meshes made the export take 25 minutes.</td>
</tr>
<tr>
<td width="33%" valign="top">💡 <b>Phones first-class</b><br>every screen needs its own phone layout check (strip instead of table, bottom sheets, camera limits).</td>
<td width="33%" valign="top">💡 <b>Hidden information stays on the host</b><br>Each player gets their own view (<code>viewFor</code>, <code>eventsFor</code>), so nobody's browser ever has other hands.</td>
<td width="33%" valign="top">💡 <b>Editing files</b><br>shell one-liners break <code>\n</code> inside strings, and most files are CRLF; use the edit tool or a small script that keeps the line endings.</td>
</tr>
</table>

<a name="mistakes"></a>

<p><img src="docs/pages/done-mistakes.svg" width="100%" alt="Mistakes we fixed"></p>

<table><tr><td>
<details>
<summary><a name="done-cases"><img align="middle" src="docs/pages/done-cases.svg" width="96%" alt="The case files"></a></summary>

> **Stadtgold export took 25 minutes**<br>
> 🔍 primitives were created straight into the big builder meshes<br>
> 🔧 cached templates, now about 10 seconds

> **Buildings squeezed or pressed into each other on narrow and corner lots**<br>
> 🔍 buildings were scaled to the lot instead of cut<br>
> 🔧 cut buildings at the lot border, checked every corner lot from the side

> **Parts floating or sticking into others (Dom tiles, Varieté lights, police flag, cranes, roof gear)**<br>
> 🔍 details placed in absolute positions that didn't follow the building<br>
> 🔧 placed relative to their own building and lot, preview renders before shipping

> **Windows invisible**<br>
> 🔍 glass sat inside the wall<br>
> 🔧 glass in front of the wall (`y -0.0015`)

> **Rotated gable roofs wrong**<br>
> 🔍 width and depth not swapped<br>
> 🔧 swap them when rotating

> **Lettering unreadable**<br>
> 🔍 text on the facade between windows<br>
> 🔧 big letters on their own sign board

> **Handelskai river flickered**<br>
> 🔍 two surfaces at the same height (z-fighting)<br>
> 🔧 river raised and kept on its lot

> **Figures sank into the board / walked through seal and rope**<br>
> 🔍 path height and flat props not matched<br>
> 🔧 walk height raised, seal and rope laid flat

> **Buildings faded when the camera came near**<br>
> 🔍 a fade meant for clear sight was too eager<br>
> 🔧 buildings stay solid

> **Camera zoomed out while following a figure; phone could zoom outside the house**<br>
> 🔍 no guard while tracking; zoom limits only for desktop<br>
> 🔧 `tracking` guard in `SgCamera.tsx`, phone zoom limited to the room

> **"Du bist dran" while the bot's piece was still moving; bot dice overlapped**<br>
> 🔍 the turn started when the state changed, not when the animation ended<br>
> 🔧 turns and bots wait for the animations to finish

> **Shared dice tray vanished before everyone saw the throw**<br>
> 🔍 the tray closed on a timer<br>
> 🔧 it stays until every throw was seen (`eventsSeq` / `seenSeq`)

> **GOALS.md still said Tailwind was open long after it was done**<br>
> 🔍 goals were only updated by hand, when someone thought of it<br>
> 🔧 `patchlog.mjs` prints the open goals after every patch note

> **Stadtgold hand header rebuilt although only the top banner should go**<br>
> 🔍 changed more than asked<br>
> 🔧 change only what was asked

> **New button and scrollbar looks only on some screens**<br>
> 🔍 the change was made where it was noticed<br>
> 🔧 change every instance of an element

> **Hoppelstumpf turn plate covered rabbits; far rabbits slow and floaty**<br>
> 🔍 camera and hop timing were not checked for the far side<br>
> 🔧 camera view offset, flat leaps and a burrow for far seats

> **Orakel: the first bidder couldn't bid 0**<br>
> 🔍 the old "may not add up" rule disabled one bid<br>
> 🔧 replaced by Mark's rule: only the last bidder has a minimum, everyone else may bid 0 (tested)

> **Hoppelstumpf leaf crown showed as a tiny bush in the corner**<br>
> 🔍 `.leave-btn svg` fixes every icon at 18px and beat the utilities<br>
> 🔧 `!` on the crown's size; check for element selectors before adding an svg to a button

> **"Von oben" turned white on hover**<br>
> 🔍 the red hover ground was deleted together with the armed one<br>
> 🔧 hover rules restored

> **Orakel phone strip showed the wrong numbers**<br>
> 🔍 a `:first-of-type` selector hit the wrong span<br>
> 🔧 own classes `.or-score__bid` / `.or-score__of`

> **A docs edit failed halfway**<br>
> 🔍 the file had CRLF line endings, the edit assumed LF<br>
> 🔧 edit scripts normalise line endings and write them back the same way

</details>
</td></tr></table>
