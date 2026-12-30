// Steps are [seconds, % of FTP]. A target of 0 means a free sprint: no ERG, ride it in your gears.
const m = n => n * 60;
const rep = (n, ...steps) => Array.from({length: n}, () => steps).flat();
const warm = [[m(3), 45], [m(3), 55], [m(2), 65], [m(2), 75]];
const cool = [[m(3), 55], [m(2), 45]];
const make = (id, type, name, main, bare) => ({id, type, name, steps: bare ? main : [...warm, ...main, ...cool]});

export const WORKOUTS = [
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
