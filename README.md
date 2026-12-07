# Tabletop

Board and card games in 3D, played online with friends (or bots) in the browser.

**Play:** https://mark-stessl.github.io/tabletop/

| Game | Players | What it is |
|---|---|---|
| **Mensch ärgere dich nicht** | 2–4 | The classic race home, on a wooden board in an attic |
| **Stadtgold** | 2–8 | Original property game with Taler: buy streets, build, trade and auction on a 3D city board, with a walking figure per player, animated cards and dice trays on the table |
| **Farbblitz** | 2–6 | Original colour-matching card game (shed your cards first) at a round table in a living room |
| **Hoppelstumpf** | 2–4 | Original rabbit race up a tree stump whose loose bark opens when the acorn turns, in a kids' playroom |

- 3D tables and rooms (React + three.js via react-three-fiber); the models are built by Blender scripts in `assets/`
- Online rooms: create a room, share the 4-letter code or link, fill empty seats with bots
- No game server: the host's browser runs the room, [Supabase Realtime](https://supabase.com/docs/guides/realtime) only relays the (end-to-end encrypted) messages
- Reload-safe: refresh the page and you're back in your seat, the host too

## How multiplayer works

The player who creates a room is the **host**. Their browser runs the room logic (`RoomManager`): it rolls the dice, checks every move against the rules engine and plays the bots. Messages between host and guests go through a **Supabase Realtime broadcast channel** per room (`tabletop:mensch:<CODE>` for every game; the name is historical). Supabase is only a relay: no database tables, no edge functions. Realtime Presence tells guests whether the room's host is online.

- Anyone who knows a room code could listen on its channel, so every guest↔host connection is **end-to-end encrypted** in the browser (ECDH P-256 handshake `hello` / `hello-ack`, then AES-GCM-256 `msg` frames; see `client/src/net/secure.ts`). Player secrets never cross the relay in clear text.
- The host should keep their tab open; if it reloads, the game is restored from local storage and guests reconnect automatically (for up to a minute).
- It works on any network that allows normal HTTPS/WebSocket traffic.

### Supabase setup

1. Create a free project on [supabase.com](https://supabase.com) (Realtime is on by default, nothing else to set up).
2. Copy **Project URL** and the **anon / publishable key** from *Project Settings → API*. Both are public values that end up in the browser bundle; never use the `service_role` key.
3. Locally: copy `client/.env.example` to `client/.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. GitHub Pages: in the repository go to *Settings → Secrets and variables → Actions → Variables* and add the repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The deploy workflow passes them to the build.

Without these values the site still loads, but creating or joining a room shows "Online-Spiel ist nicht eingerichtet."

For quick local tests without Supabase, set `VITE_SUPABASE_URL=mock` in `client/.env.local`: tabs of the same browser on the same origin then talk through `BroadcastChannel` (dev only, no presence).

## Project layout

| Folder | What it is |
|---|---|
| `packages/shared` | Rules engines (`mensch`, `stadtgold`, `farbblitz`, `hoppel`), room logic (`room`, including the bots' timing) and message protocol — pure TypeScript, tested with Vitest |
| `client` | Vite + React site: landing page, lobbies, one 3D scene per game (`src/scene/<game>`), HUDs (`src/ui/<game>`) and the Supabase Realtime transport (`src/net`) |
| `assets` | Blender scripts that build the boards, rooms, buildings and props and export the `.glb` models into `client/src/scene/<game>/models` (each script's header has its command) |

## Run locally

Needs Node 20+. For multiplayer, set up `client/.env.local` first (see [Supabase setup](#supabase-setup)).

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # rules + room logic tests
npm run build   # production build of the site
```

To try multiplayer on one computer, open `http://localhost:5173` and `http://127.0.0.1:5173` (separate storage, so they act as two players). With the `mock` relay use two tabs on the same address instead; a second tab never takes over the first tab's seat. Phones on the LAN need https for the encryption (Web Crypto), so test those against the deployed site.

## Patch notes

Every change is logged in [PATCHNOTES.md](PATCHNOTES.md) (newest first), written with `node scripts/patchlog.mjs` (see its header).

What is done, next and broken: [GOALS.md](GOALS.md).
