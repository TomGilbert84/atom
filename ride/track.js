// Where the Alpine loop sits on the ground: distance along the road -> position.
import {heightAt, LENGTH} from './route.js';

const N = 2000;
const raw = Array.from({length: N + 1}, (_, i) => {
  const a = i / N * Math.PI * 2;
  const r = 1 + 0.17 * Math.sin(3 * a) + 0.08 * Math.sin(5 * a + 1) + 0.025 * Math.sin(13 * a + 2);
  return [Math.cos(a) * r, Math.sin(a) * r];
});
const along = [0];
for (let i = 1; i <= N; i++) along.push(along[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
const scale = LENGTH / along[N];

export function pointAt(distance) {
  const d = ((distance % LENGTH) + LENGTH) % LENGTH, s = d / scale;
  let lo = 0, hi = N;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (along[mid] <= s) lo = mid; else hi = mid; }
  const t = (s - along[lo]) / (along[hi] - along[lo]);
  return {
    x: (raw[lo][0] + (raw[hi][0] - raw[lo][0]) * t) * scale,
    y: heightAt(d),
    z: (raw[lo][1] + (raw[hi][1] - raw[lo][1]) * t) * scale,
  };
}
