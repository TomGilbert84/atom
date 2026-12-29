// Totals and weekly streak, carried over from Zwift on 29 December 2026.
export const BASELINE = {
  streak: 134, streakWeek: '2026-12-21', // Monday of the last week included in the 134
  km: 13404, hours: 460, elevation: 94987, slices: 836,
};
export const MIN_STREAK_KM = 2;      // same minimum ride as Zwift
export const WEEK_GOAL_KM = 100;
const KCAL_PER_SLICE = 285;          // assumption, not Zwift's published figure

export function weekKey(time) {
  const d = new Date(time);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - (d.getDay() + 6) % 7); // back to Monday
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}
function nextWeek(key) {
  const d = new Date(key + 'T12:00:00');
  d.setDate(d.getDate() + 7);
  return weekKey(d);
}

export function streak(rides, now) {
  const ridden = new Set(rides.filter(r => r.km >= MIN_STREAK_KM).map(r => weekKey(r.start)));
  const current = weekKey(now);
  let count = BASELINE.streak;
  for (let w = nextWeek(BASELINE.streakWeek); w <= current; w = nextWeek(w)) {
    if (ridden.has(w)) count++;
    else if (w < current) count = 0; // this week is still open
  }
  return count;
}

export function totals(rides, now) {
  const sum = (list, k) => list.reduce((s, r) => s + r[k], 0);
  return {
    streak: streak(rides, now),
    weekKm: sum(rides.filter(r => weekKey(r.start) === weekKey(now)), 'km'),
    km: BASELINE.km + sum(rides, 'km'),
    hours: BASELINE.hours + sum(rides, 'seconds') / 3600,
    elevation: BASELINE.elevation + sum(rides, 'ascent'),
    slices: BASELINE.slices + Math.floor(sum(rides, 'kj') / KCAL_PER_SLICE),
  };
}

export function summarise(samples) {
  let ascent = 0;
  samples.forEach((s, i) => { if (i) ascent += Math.max(0, s.height - samples[i - 1].height); });
  return {
    start: samples[0].time, seconds: samples.length, km: samples.at(-1).distance / 1000, ascent,
    kj: samples.reduce((s, x) => s + x.power, 0) / 1000,
  };
}
