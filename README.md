# Tabletop

Classic board games in 3D, played online with friends. First game: **Mensch ärgere dich nicht**.

- Realistic 3D tabletop (React + three.js via react-three-fiber): wooden board, glossy pieces, a die that tumbles across the table
- Online rooms: create a room, share the 4-letter code or link, fill empty seats with bots
- Authoritative server: dice are rolled on the server and every move is checked against the rules
- Reload-safe: refresh the page and you're back in your seat

## Project layout

| Folder | What it is |
|---|---|
| `packages/shared` | Game rules engine (pure TypeScript, tested with Vitest) and the WebSocket protocol |
| `server` | Node WebSocket server: rooms, bots, reconnects |
| `client` | Vite + React site: landing page, lobby, 3D game scene and HUD |

## Run locally

Needs Node 20+.

```bash
npm install
npm run dev:server   # game server on ws://localhost:8787
npm run dev:client   # website on http://localhost:5173
```

Other devices on your network can join via `http://<your-ip>:5173`.

## Tests

```bash
npm test                          # rules engine tests
npx tsx server/scripts/smoke.ts   # end-to-end smoke test against a running server
```

## Configuration

- `PORT` (server): port for the game server, default `8787`
- `VITE_SERVER_URL` (client): WebSocket URL of the game server, default `ws://<page host>:8787`

## Production / deploy

In production a single Node service runs everything: the game server also serves the built website, and the page connects back to it over `wss://` on the same address.

```bash
npm ci && npm run build   # builds client/dist
npm start                 # serves the site + WebSocket game server on $PORT
```

`render.yaml` deploys it to [Render](https://render.com) as one free web service (New → Blueprint → pick this repo). Rooms live in memory, so a restart or a free-plan sleep ends running games.
