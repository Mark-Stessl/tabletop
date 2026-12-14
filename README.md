# Tabletop

Board and card games in 3D, played online with friends (or bots) in the browser.

**Play:** https://mark-stessl.github.io/tabletop/

<!-- games: written by scripts/readme.mjs -->
| Game | Players | What it is |
|---|---|---|
| **Mensch ärgere dich nicht** | 2–6 | The classic race home, on a wooden board in an attic |
| **Stadtgold** | 2–8 | Original property game with Taler: buy streets, build, trade and auction on a 3D city board, with a walking figure per player, animated cards and dice trays on the table |
| **Farbblitz** | 2–6 | Original colour-matching card game (shed your cards first) at a round table in a living room |
| **Hoppelstumpf** | 2–4 | Original rabbit race up a tree stump whose loose bark opens when the acorn turns, in a kids' playroom |
| **Orakel** | 3–6 | Original trick-taking card game: bid how many tricks you win each round, with illustrated cards of four peoples, Orakel and Narr cards, at a candlelit table |
| **Pecunia non olet** | 2–6 | Roman latrine card game: seat your guests, collect Sesterces and get in the way of the others with action cards, in a tavern |
<!-- /games -->

- 3D tables and rooms (React + three.js via react-three-fiber); the models are built by Blender scripts in `assets/`
- Online rooms: create a room, share the 4-letter code or link, fill empty seats with bots
- No game server: the host's browser runs the room, [Supabase Realtime](https://supabase.com/docs/guides/realtime) only relays the (end-to-end encrypted) messages
- Reload-safe: refresh the page and you're back in your seat, the host too
