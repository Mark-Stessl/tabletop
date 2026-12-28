<!-- built by scripts/pages.mjs -->

<p><a href="../../DONE.md">← Done and learned</a></p>

<p><img src="done-platform-top.svg" width="100%" alt="Platform"></p>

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

<p><a href="../../DONE.md">← Done and learned</a></p>
