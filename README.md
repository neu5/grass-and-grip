# Tiny Laps

A small isometric racing game for the browser, in the spirit of GeneRally. Up to eight cars (humans and AI) race on a shared keyboard, on a phone or in online rooms. Built with TypeScript and Three.js.

## Run it

Needs Node 26 or newer (`nvm use` picks it up).

```bash
npm install
npm run dev        # http://localhost:47315
npm test
npm run typecheck
npm run build      # client build into dist/
npm start          # production: serves dist/ and the websocket on $PORT (default 47315)
```

The menu is at `/`, online rooms at `/room` and the track editor at `/editor`. One Node process serves the client and the game server, with hot reload in dev.

## Controls

| Mode | Drive | Handbrake |
| --- | --- | --- |
| 1 player | Arrows or WASD | Space / Shift |
| 2 players, P1 | Arrows | Right Shift / Enter |
| 2 players, P2 | WASD | Left Shift / Space |

| Key | Does |
| --- | --- |
| `C` | Switch camera: follow or whole track |
| `M` | Mute |
| `R` | Restart a single race (local) |
| `Esc` / `P` | Pause (one player); with two players `Esc` goes to the menu |
| `F` | FPS and frame-time meter |
| `U` | Show checkpoints |
| `F3` | Network overlay (online) |

**Phones** play in landscape. Slide your left thumb on the left half of the screen to steer; the pedals are on the right.

## Tracks

| Track | Size | What it's like |
| --- | --- | --- |
| Red Canyon | Small | Desert switchbacks between rock ridges |
| Meadow Ring | Small | Quick loop round a pond, S-bends, sand traps |
| Frost Hollow | Small | Snow, frozen ponds, black ice in the S-bends |
| Old Town | Medium | Walled figure-8 street circuit with a flyover |
| Harbor Bridge | Medium | Quay road with two bridges over the docks |
| Jungle Temple | Medium | Dirt road, mud holes, a river bridge, temple ruins |
| Harvest Rally | Medium | Gravel farm lanes with square corners |
| Alpine Pass | Large | Double hairpin, mountain sweeper, frozen lake |
| Grand Prix | Large | Wide F1-style circuit with kerbs and gravel traps |
| Riverside City | Large | City streets that cross the river twice |

Surfaces from most to least grip: asphalt, dirt, gravel, grass, snow, mud, sand, water, ice.

## Racing

- **Cars:** Rally (all-rounder), F1 (fastest on asphalt, fragile, hopeless off it), Buggy (best off the road), Truck (heavy and sturdy, shoves others) and Kart (light, quick in tight corners). The grid can be mixed or all one car.
- **Options:** damage, tyre wear and fuel use (off, normal or double), car contact, and whether the standings show every car's details.
- **Pit stops:** worn tyres, an empty tank and damage slow you down. Stop in a pit box to fix all three.
- **AI:** Easy, Medium, Hard or any percentage. AI cars make pit stops too.
- **Starting grid:** random. In a championship, later rounds line up in points order.
- **Championship** (local): pick tracks in order. Races score 10-8-6-5-4-3-2-1. The season is saved in the browser.
- **Timing:** the standings show each car's gap to the leader, updated at every checkpoint. The browser keeps the three best laps ever for each track, and drops them if that track's layout changes.

## Online

Open `/room`, or `/room?id=name` for a separate room, in up to eight browsers. The first player in is the host and picks the track, laps, AI and options. The race starts when everyone is ready.

- If you join during a race, you watch until the next one.
- If a player leaves mid-race, AI takes over the car.
- The race ends 60 seconds after the first human finishes.

To fake a bad connection: `FAKE_LAG_MS=150 FAKE_JITTER_MS=40 npm run dev`

## Track editor

Draw a small, medium or large track at `/editor`: road, hills, rivers, painted surfaces, objects and barriers. Bridges appear where the road crosses water, and a live check marks anything that can't be raced. **Save & race** opens the track in the menu. Tracks can be exported and imported as JSON, and an online host can race their own.

## Deploy

Any host that runs one long-lived Node process with websockets works. Use a single instance, because rooms live in memory.

- Build: `npm ci --include=dev && npm run build`
- Start: `npm start`

On Render, create a Blueprint from this repo; `render.yaml` has the settings. Pick a region near your players.

## How it works

```
src/sim/      the race itself: physics, AI, tracks, pit stops (no browser code)
src/client/   Three.js renderer, HUD, sound, input
src/net/      messages, rooms, prediction, interpolation
src/server/   HTTP and websocket server
scripts/      AI and race reports
tests/        Vitest
```

- **Same race everywhere.** The sim is deterministic: fixed 1/60 s steps, its own sin/cos and no hidden randomness. The server and every browser run the same code.
- **Plain data.** State and inputs are JSON, and `step()` never changes its input.
- **Drawing never affects the race.** The sim is 2D; the renderer, HUD and sound only read from it.
- **The server decides.** It runs 60 steps and sends 20 snapshots a second. Your browser predicts your own car and corrects it from each snapshot; other cars are shown about 100 ms late, so they move smoothly.

To compare your driving with the AI, use **Download laps** on the pause or race-over screen, then:

```bash
npx tsx scripts/ai-report.ts --human laps.json    # where you beat the AI, part by part
npx tsx scripts/race-report.ts laps.json          # pit stops, tyre wear and time off the road
```
