// One sample per second of riding. Slots are fixed 1000 ms apart, so late timer ticks don't add up.
export const newClock = now => ({next: now + 1000});

// Returns the time to record a sample at, or null if it isn't due yet.
export function tick(clock, now) {
  if (now < clock.next) return null;
  let at = clock.next;
  if (now - at >= 1000) at = now; // the phone stalled: carry on from here
  clock.next = at + 1000;
  return at;
}
