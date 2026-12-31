# Notes for Claude

Atom Ride is a personal Zwift-style app for one rider's Wattbike Atom (version one), used in Chrome on an Android phone (OnePlus 8T). See README.md and TEST_PLAN.md.

## Working here

- Plain ES modules, no build, no framework, no npm dependencies. Keep it that way unless the owner asks.
- `node --test tests/*.mjs` before every commit. Add a test for new logic; put logic in pure modules so it can be tested.
- A push to `main` publishes the live app the owner rides with. Use a branch and pull request for review work and experiments.
- The repository is public. Never commit passwords, tokens, ride files or health data.
- The owner likes direct, concise, honest answers. Say what was checked and what was not.

## Layout

| File | Job |
|---|---|
| `index.html` | Bluetooth test page with a downloadable log |
| `ride/index.html`, `ride/app.js` | Screens, ride loop (every 250 ms), 3D render loop, storage |
| `ride/bike.js` | Bluetooth connection, FTMS decoding and commands, simulated bike |
| `ride/gear.js` | Wattbike's own service for the gear number |
| `ride/physics.js`, `route.js`, `track.js` | Speed from power, gradients, loop shape |
| `ride/workouts.js`, `chase.js` | Workouts, yeti |
| `ride/stats.js` | Streak, totals, starting figures brought from Zwift |
| `ride/fit.js`, `backup.js` | FIT writer, backup file |
| `ride/world.js`, `ride/vendor/` | three.js scene, built in code (no asset files) |
| `ride/sw.js` | Network first, cache for offline. **Add new files to `FILES`** |

## Bike protocol

- FTMS service `0x1826`: bike data `0x2AD2`, control point `0x2AD9` (`0x00` request control, `0x07` start, `0x05` target watts, `0x11` gradient simulation).
- The Atom sends no heart rate or device information over FTMS.
- Gears: service `b4cc1223-bc02-4cae-adb9-1217ad2860d1`, notify `b4cc1224-...`. Frames are `[sequence, model, command, value...]`; command `0xB6` is the gear. A gear is only sent when it changes, so the screen shows a dash until the first shift.
- The gear protocol was learned from the BikeControl project, which has a non-commercial licence. Do not copy its code.

## Product decisions

- A weekly distance target that every ride counts towards, not a day-by-day plan.
- No manual entry of outside rides.
- Workouts around 30 minutes matter most.
- "Hill feel" scales the gradient sent to the bike, not the gradient used for speed.
- In workouts, speed is calculated as flat even though the scenery rises and falls.
- The name is Atom Ride for now.

## Known issues

- **The ride clock runs slow.** `app.js` records a sample when at least 1000 ms have passed, checked every 250 ms, then restarts the count from that moment. Late ticks add up: 1:55 shown after 120 s in headless Chrome. Workout intervals and the FIT timer use the sample count, so they are affected too.
- Gear display inside the ride app has not been separately confirmed on the bike.
- Performance and battery on long 3D rides are untested.

## To do

- Coastal and moon worlds, each with its own chaser
- Ghost rider, Bluetooth heart rate strap, GPX routes
- When the owner stops using Zwift: update `BASELINE` in `stats.js` with final totals, and clear rides already counted in them

## GitHub Actions ideas

There are no workflows in the repo yet. Pages is published by GitHub's built-in branch deployment.

1. Run the unit tests on every push and pull request.
2. Add Playwright browser tests with the Simulated bike, and keep screenshots as artifacts.
3. Check every file in `ride/` is listed in `sw.js`.
4. Deploy Pages from a workflow only when tests pass (needs Settings > Pages > Source set to GitHub Actions).
5. Try automated pull request review with Claude (needs an API key or token stored as a repository secret).
