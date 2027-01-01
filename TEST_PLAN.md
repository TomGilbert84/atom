# Test plan

## Scope

Atom Ride on Chrome for Android with a Wattbike Atom (version one). Desktop Chrome with the simulated bike covers most screen behaviour. Out of scope: other bikes, iPhone (no Web Bluetooth), multiplayer.

## Main risks, in order

1. Losing ride data or the streak (stored only in the browser)
2. Wrong resistance on the bike
3. Wrong figures in the app or in Garmin
4. The 3D view being too slow or draining the phone

## Automated

`node --test tests/*.mjs` covers bike data decoding, resistance commands, physics, gradients, FIT writing, streak and totals, gear frames, workouts, chase logic, the track loop and backup.

Not automated yet: anything in `ride/app.js` or `ride/world.js`, the service worker, and real Bluetooth.

Worth adding: browser tests (Playwright) using the Simulated bike, and a FIT check with Garmin's `@garmin/fitsdk`.

## Manual: no bike needed

| ID | Steps | Expected |
|---|---|---|
| S1 | Open the app, tap Simulated bike, Start | Power 180, cadence 85, speed and distance rise |
| S2 | Ride 60 s by a stopwatch | App time matches to within a second or two |
| S3 | Pick a workout, Start | Target, Interval left, Next and Total left update; -5% and +5% change the target |
| S4 | Finish, confirm | FIT file downloads; totals and streak unchanged (simulated) |
| S5 | Start, reload the page mid-ride | Ride is restored with the same time and distance |
| S6 | Disconnect on the simulated bike | Test data cleared, status "Not connected" |
| S7 | Back up, clear site data, Restore | Rides and settings return; restoring twice adds no duplicates |
| S8 | Restore a non-backup file | "Could not restore", existing rides untouched |
| S9 | Load once, go offline, reload | App and 3D world still load |
| S10 | Ride view: Numbers only | No 3D; chase shown as a track |
| S11 | Yeti chase: Off | No yeti, mirror or message |
| S12 | Portrait and landscape on a phone | No scrolling or overlap on the ride screen |
| S13 | With an unfinished real ride, tap Simulated bike | Refused; the ride is untouched |

## Manual: on the bike

| ID | Steps | Expected |
|---|---|---|
| B1 | Connect Atom, 10 times | Connects every time |
| B2 | Compare power and cadence with Wattbike Hub | Close match (Hub and Atom Ride one after the other) |
| B3 | Free ride over the climbs | Resistance follows the gradient, including 16% |
| B4 | Shift up and down | Gear number follows; resistance changes |
| B5 | Workout | Resistance holds each target; sprints free you to use gears |
| B6 | Turn the bike off mid-ride, reconnect | Ride kept; continues after Start |
| B7 | Lock the screen or switch apps mid-ride | Ride is not lost |
| B8 | 30-minute ride in 3D | Smooth, screen stays awake, phone not too hot |
| B9 | Stop pedalling until caught | One catch only; distance and message shown |
| B10 | Upload the FIT file to Garmin Connect | Cycling activity with matching time, distance and power |

## Status at 31 December 2026

| Check | Result |
|---|---|
| Connect, live data, gradient control (test page) | Passed on the bike |
| Gear frames (test page) | Passed on the bike |
| Gear display in the ride app (B4) | Passed on the bike |
| Garmin import of an app FIT file | Passed |
| 3D view on the phone | Looked good on a short first try |
| Workout resistance (B5), drop and reconnect (B6), long ride (B8) | Not confirmed |

## Reporting a bug

Note the phone, what you did, what you expected and what happened, with a screenshot. For Bluetooth problems, attach the test page's downloaded log.
