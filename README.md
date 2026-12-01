# Tabletop

Classic board games in 3D, played online with friends. First game: **Mensch ärgere dich nicht**.

**Play:** https://mark-stessl.github.io/tabletop/

- Realistic 3D tabletop (React + three.js via react-three-fiber): wooden board, glossy pieces, a die that tumbles across the table
- Online rooms: create a room, share the 4-letter code or link, fill empty seats with bots
- No backend: the host's browser runs the room, friends connect browser-to-browser (WebRTC via [PeerJS](https://peerjs.com))
- Reload-safe: refresh the page and you're back in your seat, the host too

## How multiplayer works

The player who creates a room is the **host**. Their browser runs the room logic (`RoomManager`): it rolls the dice, checks every move against the rules engine and plays the bots. Guests connect directly to the host's browser over a WebRTC data channel; the free PeerJS cloud service is only used to find each other (signalling).

- The host should keep their tab open; if it reloads, the game is restored from local storage and guests reconnect automatically.
- Some networks (strict company or school Wi-Fi, some mobile carriers) block direct connections. Then joining fails with a hint to try another network.

## Project layout

| Folder | What it is |
|---|---|
| `packages/shared` | Rules engine, room logic (`RoomManager`) and message protocol — pure TypeScript, tested with Vitest |
| `client` | Vite + React site: landing page, lobby, 3D game scene, HUD and the peer-to-peer transport |

## Run locally

Needs Node 20+ and an internet connection (for PeerJS signalling).

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # rules + room logic tests
```

To try multiplayer on one computer, open `http://localhost:5173` and `http://127.0.0.1:5173` (separate storage, so they act as two players).

## Deploy

Every push to `main` runs `.github/workflows/pages.yml`: tests, build with base path `/<repo>/`, publish to GitHub Pages.
