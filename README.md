# Circular Pong Roguelike PvP

A full browser-first **Circular Pong** game with local multiplayer, roguelike upgrades, mobile controls, and online room-based multiplayer.

## Repo Structure

```
/client   # Vite + TypeScript browser game (Canvas2D)
/server   # Node.js + Socket.IO authoritative game server
/docs     # verification notes
```

## Milestone Plan (implemented)

- **v1.0 Core**: Circular arena, 2 local players, robust bounce/separation, scoring, menu/hud/pause/restart/gameover.
- **v2.0 Roguelike**: Data-driven cards, rarity weighting, per-player upgrade picks between points.
- **v3.0 Polish**: Neon visuals, shake/trail, WebAudio SFX, better HUD, optional training vs AI.
- **v4.0 Online**: Create/join room codes, authoritative server simulation, snapshot sync, input rate guard, disconnect timeout.
- **v5.0 Mobile**: Responsive canvas and touch controls for both players.

## Client Setup (local + mobile web)

```bash
cd client
npm install
npm run dev
```

Build/preview:

```bash
npm run build
npm run preview
```

## Server Setup (online mode)

```bash
cd server
npm install
npm run start
```

Server runs on `http://localhost:3001`.

## Controls

- Player 1: `A` / `D`
- Player 2: `←` / `→`
- Pause: `Esc` or HUD pause button
- Mobile: on-screen rotate buttons per player

## Gameplay Rules

- Circular arena boundary is the goal line.
- If ball hits paddle arc: reflect across radial normal + push-out epsilon + hit cooldown.
- If ball hits uncovered boundary: opponent scores.
- First to target score (default 7) wins.
- After each point: card draft (3 choices, pick 1 or skip), upgrades persist for match.

## Online Play

1. Start server (`/server`).
2. Start client (`/client`).
3. In menu choose **Play Online**.
4. Create or join a room code.

Notes:
- Server is authoritative for ball, scoring, and paddle movement.
- Clients send only input directions.
- Impossible high-rate inputs are rate-limited.
- Disconnect grace period is 12s before room closes.

## Deployment

### Client (GitHub Pages)

1. `cd client && npm run build`
2. Deploy `client/dist` to GitHub Pages (e.g. `gh-pages` branch or Actions).
3. Set server URL in client (currently `http://localhost:3001` in `src/main.ts`) to production server URL.

### Server (Node host)

Deploy `/server` to Render/Fly/Railway/VM:

- Install dependencies
- Run `npm run start`
- Expose `PORT` env var if required.

## Mobile APK (optional via Capacitor)

1. Build web app: `cd client && npm run build`
2. Add Capacitor to client project.
3. Set `webDir` to `dist`.
4. `npx cap add android`
5. `npx cap copy android`
6. Open Android Studio and build APK.

## Verification

See `docs/verification.md` for bounce/sticking/scoring validation checklist and repro steps.
