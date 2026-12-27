# IOPsy mini

A small 3D meeting room (max 8 people) with voice, camera and screen share. Pick woman or man, enter, walk around a cozy office with a garden view.

Stack: Vite + React + TypeScript + react-three-fiber, a ~100-line Node WebSocket server, self-hosted LiveKit (SFU) for media.

## Run locally
```
npm install
npm run build
npm start            # http://localhost:3010
```
Put `livekit-server(.exe)` in `bin/` (https://github.com/livekit/livekit/releases). Dev mode: `npm run dev` (client on :5190).
Phones on the same Wi-Fi need HTTPS for mic/camera (browser rule) — use a tunnel or deploy per HOSTING.md.

## Test
`npm run test:e2e` (server running) — real Chrome with fake devices: gender join, voice packets received, camera, screen share, phone emulation.

## Notes
- Moderation: none needed here; nobody can switch on another person's mic/camera/screen (the server never offers it).
- Screen share works from desktop browsers. Phone browsers (Chrome Android, Safari iOS) do not offer it at all; the button explains this.
- Env: `PORT`, `MAX_PLAYERS`, `ALLOWED_ORIGIN`, `LK_EXTERNAL_IP=1`, `NODE_IP`, `LIVEKIT_PORT`, `VITE_SERVER`.

## Cloudflare (free plan)
`cloudflare/worker.js` is the same room server as one Worker + one Durable Object, and the built site is served as static assets. Config: `wrangler.jsonc`.
- Deploy: `npm run build`, then `npx wrangler deploy`.
- Voice, camera and screen go straight between the people in the room (`src/mesh.ts`), with Cloudflare Realtime TURN as the relay when a network blocks direct links. Each person uploads once per listener, so quality steps down as the room fills.
- Secrets (Settings > Variables and secrets, type Secret): `ADMIN_PASSWORD`, without which nobody can enter, and `TURN_KEY_ID` + `TURN_KEY_API_TOKEN` from Realtime > TURN Server. If `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` are all set, LiveKit is used instead.
- Test: `cloudflare/test.mjs` (its first lines say how).

## Speed
- `src/perf.ts` notices browsers that draw on the processor (no graphics card, or acceleration switched off). `src/scene/Painter.tsx` then paints the room and garden once, at full sharpness, whenever the camera rests, and draws only the people over it; while the camera moves it draws everything smaller, with fewer triangles. A device with a graphics card gets the same treatment by itself if its frames turn out slow; the rest draw everything every frame.
- Anything that never moves belongs on layer `STILL` (`markStill`); call `restage()` when it changes.
- `public/models/**/*.lod.bin` are the shorter triangle lists. Rebuild them with `tools/lod.mjs` after changing a model.
