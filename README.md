# Atom Ride

A small Zwift-style riding app for the Wattbike Atom (version one), running in Chrome on Android. It talks to the bike over Bluetooth, so there is nothing to install from an app store and no server.

- App: https://tomgilbert84.github.io/atom/ride/
- Bike test page (raw Bluetooth log): https://tomgilbert84.github.io/atom/

## What it does

- Free ride on a 4.9 km Alpine loop, with resistance following the gradient (up to 16%)
- 3D Alpine world, mini-map and elevation profile, or a numbers-only view
- A yeti that chases you, paced from your FTP or the workout target
- 27 workouts that set the bike's resistance to a target power (ERG mode)
- Gear number from the bike's own shifters
- Weekly distance target, weekly streak and running totals
- FIT file download for Garmin Connect
- Backup and restore, and it opens offline

## Using it

1. Open the app link in Chrome on your Android phone and add it to the home screen.
2. Set your FTP and weight.
3. Pick **Free ride** or a workout, then **Connect Atom**. Close Zwift and Wattbike Hub first.
4. Tap **Start**. When you finish, the app downloads a FIT file.
5. Upload the file on Garmin Connect's Import Data page.

No bike to hand? **Simulated bike** gives steady made-up data. Simulated rides do not count towards totals.

Rides and settings are stored only in the phone's browser. Use **Back up my rides** now and then.

## Developing

No build step and no dependencies to install. Plain JavaScript modules.

```sh
node --test tests/*.mjs        # unit tests
python3 -m http.server 8000    # then open http://localhost:8000/ride/
```

Web Bluetooth needs Chrome and either HTTPS or localhost. A push to `main` publishes to GitHub Pages.

See [TEST_PLAN.md](TEST_PLAN.md) for testing and [CLAUDE.md](CLAUDE.md) for how the code fits together.

## Credits

3D drawing uses [three.js](https://threejs.org) (MIT, licence in `ride/vendor/`).
