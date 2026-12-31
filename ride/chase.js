// The yeti: a second rider with the same weight on the same road, at a set power.
import {stepSpeed} from './physics.js';

export const START_GAP = 50, MAX_GAP = 150;
const HEAD_START = 30, REST = 10, DRAMA = 3; // seconds, seconds, gap change multiplier
export const LEVELS = {easy: [55, 88], steady: [65, 92], hard: [75, 96], brutal: [85, 100]}; // [% of FTP, % of workout target]

export function yetiWatts(level, ftp, target) {
  const [ofFtp, ofTarget] = LEVELS[level];
  return target ? target * ofTarget / 100 : ftp * ofFtp / 100; // no target: free ride or sprint
}

export const newChase = () => ({gap: START_GAP, speed: 0, caught: 0, wait: HEAD_START, stopped: false});

// Advances the chase in place. Returns true at the moment the rider is caught.
export function stepChase(c, {riderSpeed, power, watts, grade, mass, dt}) {
  c.speed = stepSpeed(c.speed, watts, grade, mass, dt);
  if (c.stopped) { if (power > 0) c.stopped = false; return false; } // no repeat catches while you're off the pedals
  if (c.wait > 0) { c.wait -= dt; c.speed = riderSpeed; return false; }
  c.gap = Math.min(MAX_GAP, c.gap + (riderSpeed - c.speed) * DRAMA * dt);
  if (c.gap > 0) return false;
  Object.assign(c, {gap: START_GAP, wait: REST, caught: c.caught + 1, stopped: power === 0});
  return true;
}

// Always says how far back he is; after a catch, adds when he sets off again.
export function chaseLabel(c) {
  const far = `Yeti ${Math.ceil(c.gap)} m behind`;
  if (!c.caught) return far;
  if (c.stopped) return `${far}\nCaught! Pedal to restart`;
  if (c.wait > 0) return `${far}\nCaught! He moves in ${Math.ceil(c.wait)} s`;
  return `${far} · caught ${c.caught}`;
}
