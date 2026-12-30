// Steps are [seconds, % of FTP]. A target of 0 means a free sprint: no ERG, ride it in your gears.
const m = n => n * 60;
const rep = (n, ...steps) => Array.from({length: n}, () => steps).flat();
const warm = [[m(3), 45], [m(3), 55], [m(2), 65], [m(2), 75]];
const cool = [[m(3), 55], [m(2), 45]];
const make = (id, type, name, main, bare) => ({id, type, name, steps: bare ? main : [...warm, ...main, ...cool]});

// 30 minutes: 6 to warm up, 21 of work, 3 to cool down.
const short = (id, type, name, main) =>
  ({id, type, name, steps: [[m(2), 45], [m(2), 60], [m(2), 72], ...main, [m(3), 50]]});

export const WORKOUTS = [
  make('rec30b', 'Recovery', 'Cadence play', [[m(5), 45], ...rep(5, [m(2), 55], [m(2), 50]), [m(5), 45]], true),
  short('end30a', 'Endurance', 'Steady 21', [[m(21), 70]]),
  short('end30b', 'Endurance', 'Rolling tempo', rep(3, [m(4), 65], [m(3), 80])),
  short('ss30a', 'Sweet Spot', '2 x 9 min', rep(2, [m(9), 90], [m(1.5), 55])),
  short('ss30b', 'Sweet Spot', 'Over and back', rep(3, [m(3), 86], [m(2), 94], [m(2), 55])),
  short('th30a', 'Threshold', '3 x 5 min', rep(3, [m(5), 99], [m(2), 50])),
  short('th30b', 'Threshold', 'Over-unders', rep(2, ...rep(3, [m(2), 95], [m(1), 106]), [m(1.5), 50])),
  short('vo30b', 'VO2 Max', '6 x 90 s', rep(6, [90, 118], [m(2), 50])),
  short('vo30c', 'VO2 Max', '30/30 blast', rep(2, ...rep(9, [30, 125], [30, 50]), [m(1.5), 50])),
  short('sp30b', 'Sprinting', '10 x 10 s', rep(10, [10, 0], [116, 55])),
  short('cl30a', 'Climbing', '3 short climbs', rep(3, [m(3), 85], [m(2), 100], [m(2), 50])),
  short('cl30b', 'Climbing', 'Steepening hill', [...rep(2, [m(3), 78], [m(3), 88], [m(2), 98], [m(1), 115], [m(1.5), 50])]),
  make('rec30', 'Recovery', 'Easy spin', [[m(5), 45], [m(20), 55], [m(5), 45]], true),
  make('rec45', 'Recovery', 'Spin with lifts', [[m(5), 45], ...rep(5, [m(5), 55], [m(2), 50]), [m(5), 45]], true),
  make('end45', 'Endurance', 'Steady base', [[m(30), 68]]),
  make('end75', 'Endurance', 'Long blocks', rep(3, [m(18), 70], [m(2), 55])),
  make('end105', 'Endurance', 'Big day', rep(4, [m(20), 68], [m(3), 55])),
  make('ss45', 'Sweet Spot', '3 x 8 min', rep(3, [m(8), 90], [m(3), 55])),
  make('ss70', 'Sweet Spot', '3 x 15 min', rep(3, [m(15), 90], [m(4), 55])),
  make('th45', 'Threshold', '4 x 6 min', rep(4, [m(6), 98], [m(3), 50])),
  make('th60', 'Threshold', '2 x 20 min', rep(2, [m(20), 97], [m(5), 50])),
  make('vo30', 'VO2 Max', '5 x 2 min', rep(5, [m(2), 115], [m(2), 50])),
  make('vo50', 'VO2 Max', '30/30s', rep(3, ...rep(8, [30, 125], [30, 50]), [m(4), 50])),
  make('sp30', 'Sprinting', '8 x 15 s sprints', rep(8, [15, 0], [105, 50])),
  make('sp45', 'Sprinting', '3 sets of sprints', rep(3, ...rep(5, [20, 0], [100, 50]), [m(3), 55])),
  make('cl45', 'Climbing', 'Stepped climbs', rep(3, [m(3), 80], [m(3), 90], [m(2), 105], [m(3), 50])),
  make('cl70', 'Climbing', 'Long ascent', rep(2, [m(10), 82], [m(8), 90], [m(4), 100], [m(5), 50])),
];

export const duration = w => w.steps.reduce((s, [sec]) => s + sec, 0);

export function stepAt(workout, elapsed) {
  let end = 0;
  for (let i = 0; i < workout.steps.length; i++) {
    const [sec, pct] = workout.steps[i];
    end += sec;
    if (elapsed < end) return {index: i, pct, left: end - elapsed, next: workout.steps[i + 1]?.[1], done: false};
  }
  return {index: -1, pct: 50, left: 0, done: true}; // easy spin until you finish
}

export const watts = (pct, ftp, intensity = 100) => Math.round(pct * ftp * intensity / 10000);
