// Alpine loop: [length in metres, gradient %]. Heights sum to zero.
export const SEGMENTS = [[500,0],[600,3],[400,6],[300,1],[900,-5],[400,0],[300,5],[500,-3],[200,16],[400,-8],[400,0]];
export const LENGTH = SEGMENTS.reduce((s, [len]) => s + len, 0);

export function gradeAt(distance) {
  let d = distance % LENGTH;
  for (const [len, g] of SEGMENTS) { if (d < len) return g; d -= len; }
  return 0;
}

export function heightAt(distance) {
  let d = distance % LENGTH, h = 0;
  for (const [len, g] of SEGMENTS) { h += Math.min(d, len) * g / 100; d -= len; if (d <= 0) break; }
  return h;
}
