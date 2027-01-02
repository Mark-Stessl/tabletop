<!-- built by scripts/pages.mjs -->

<p><a href="../../DONE.md">← Done and learned</a></p>

<p><img src="done-lately-top.svg" width="100%" alt="Lately"></p>

- ✅ **Patch notes on the site** (2027-01-02): `News.tsx` shows one patch a day, once the day is over; `scripts/patchdays.mjs` puts the day together at build time, so nothing is bundled by hand any more.
- ✅ **Zinnenwacht: pick your house** (2027-01-02): free houses or a bot’s (`zwHouse`), a log fire that crackles (`client/src/scene/zinnen/fire.js`); Space rolls again everywhere (the closed Esc menu no longer counts as a dialog); a workflow keeps Supabase awake (`.github/workflows/keep-awake.yml`).
- ✅ **Ei-Alarm opens smoothly** (2027-01-02): no Schnappalarm scene behind its lobby any more; the barn (`client/src/ui/eialarm/nest.ts`) is built in small steps while the menu is open and kept for the next visit, shaders are ready before they show, and the picture gets a little coarser by itself below 50 fps.
- ✅ **Ei-Alarm (2027-01-02)** (`client/src/ui/eialarm/`, rules in `packages/shared/src/crocodoc` with `pegs`): push corn into the nest box without waking Hildegard; lobby on a lit board, rulebook, camera flight from the lobby to the table (`RIDE` in `stage.ts`), a golden egg now and then (`GOLD_ONE_IN`), seven avatars. Dice shed a little more again (`PIECES`, `AIRY`, `SMOKE` in `scene/dice/debris.ts`)
- ✅ **Menu behind Esc, in every game (2027-01-02)** (`client/src/ui/EscMenu.tsx`, `client/public/screen.js`): sound, picture (full screen, graphics, calmer motion), keys, room with link, rules and leaving, in the colours of the game
- ✅ **Airship camera (2027-01-02)**: in the Wolkenkurbel every camera move runs on a spring (`cameraRun` in `public/wolkenkurbel/game.js`), on the ship it leans in to the throw and the walking figure and turns only so far. `cameraRest` waits until the picture stands before fields get their buttons. The hand is fully visible. The pieces of a start throw come from behind the die.
- ✅ **Start throws in 3D (2027-01-02)**: whoever wears a dice skin throws the real 3D die for who begins, in all six games with that page (`ui/profile/solidDie.ts` draws it over the folded cube and copies its motion). The plain dice got tight corners. The profile no longer jumps when a die is picked.
- ✅ **Finishing round (2027-01-02)**: far fewer dice pieces, none while the die is held; the dice menu wipes from one skin to the next (`coat.ts`, clip planes). Flutwacht harbour: the die falls into the basin (`BASIN` in `harbour/plan.ts`), rings show where a boat can go (`scene/Targets.tsx`). Play again in Flutwacht and Stadtgold (new table per match key). Full screen button (`ui/FullScreen.tsx`; the page games have their own in their bars). Sound settings live in the account (`user_metadata.sound`). Nobody can touch the table while somebody loads (`ui/Waiting.tsx`).
- ✅ **Wolkenkurbel, second map (2027-01-02)**: the Sternenfähre, an airship with four decks. Same fields and rules. The host picks the map in the lobby (two pictures), the background fades along; the ship is only built once it is picked (`public/wolkenkurbel/ship.js`, `garde.glb`).
- ✅ Nine dice redesigned (all but Sternenglas): real surfaces and parts (`scene/dice/kit.ts`), and pieces with physics that break off and stay lying (`debris.ts`; it looks at the scene from above to know the ground). The pictures in `client/public/dice` are baked.
- ✅ Five new dice skins (6–10): Lebkuchen, Knopfstoff, Frosteis, Goldriss, Uhrwerk. A throw can now end on a real thing (gingerbread, jeans, plate) and a clock with turning hands. The profile shows dice sorted by rarity (`DICE_SHOWN`); a new die also needs its row in `shop_items`.
- ✅ New link preview picture (`client/public/og-v3.png`) made of real game shots. Give it a new file name on every change, or messengers keep showing the old one.
- ✅ Hoppelstumpf: rabbits come up clear of the stairs on every map; the clover no longer flickers.
- ✅ Hoppelstumpf: wider table with a wooden tray for the cards; every rabbit starts through a hole to the foot of the stairs; first choose a rabbit, then its space (Q, W, E); the lily pads fold down like the lids of the stump.
- ✅ Hoppelstumpf: every team waits two by two in its own corner of the table, the cards lie at the right; both are drawn once for all three maps (`scene/hoppel/start.ts`).
- ✅ Hoppelstumpf polish: traps are fully secret until they snap shut and never throw a rabbit off the path; calm water, lily pads that lie on the water and sink into a whirl, clover without base and blossoms; trapper's ears fixed; the podium keeps moving; larger player panel, wooden sound panel.
- ✅ The Bachlauf of Hoppelstumpf is built in code like the Schlucht (`scene/hoppel/brook.ts`, shared parts in `parts.ts`), with lily pads that fold open over a whirl; name plates light up at the table in Zinnenwacht and its die stays where it lands.
- ✅ A bought avatar cracks and bursts open to drums, each rarity with its own length; colours, dice and the welcome gift have their own sound.
- ✅ Five dice skins for Flutwacht, Stadtgold and Wolkenkurbel, each game can keep its own die; Sternenglas is the welcome gift for every account
- ✅ Eight Flutwacht avatars from the sea chart and eight for Glutruine (dragons, gold, torch, egg)
- ✅ Lobbies: the way back and the host badge sit inside every card, sharp pictures of the real tables behind them, four-letter room codes, one online dot for all
- ✅ Stadtgold and Orakel lobbies show the profile avatar at the name, like all the other games
- ✅ Orakel lobby with three tarot cards, Donnerbalken lobby with hanging wooden signs
- ✅ Twelve avatars for Die zersplitterte Krone: the six rulers and six own signs
- ✅ Every game: a bot plays for a player who is gone for 45 seconds, at normal pace, until they are back
- ✅ Seeschlacht and Die zersplitterte Krone played through online with a friend
- ✅ Main menu: swiping through the games with the mouse, sharp pictures of every table
- ✅ Eichhörnchenalarm played online with friends; a pull goes on when the host comes back

**What it taught us**

- 🎲 Water as one convex hull keeps a die spinning, crossed boxes do not.
- 🎲 Next to a small tray the ground falls away, so never take the lowest height around a die.
- 🎲 Its leaves had sides standing up in the middle, right on top of each other.
- 🎲 Thin leaves turn black when they stand up under the lamp, so they get a little light of their own
- 🎲 A canvas pays for its first drawing, so the whole show is drawn once while the figure is only looked at

<p><a href="../../DONE.md">← Done and learned</a></p>
