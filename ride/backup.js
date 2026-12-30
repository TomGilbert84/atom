// Your rides and settings as one file, so clearing the browser can't lose your streak.
export const SETTINGS = ['ftp', 'weight', 'goal', 'feel', 'chaser', 'view'];

export const makeBackup = (rides, settings) => JSON.stringify({app: 'atom-ride', rides, settings});

// Returns the merged rides and the saved settings. Never drops rides already on the phone.
export function readBackup(text, current) {
  let data;
  try { data = JSON.parse(text); } catch { data = null; }
  const ok = r => r && ['start', 'seconds', 'km', 'ascent'].every(k => Number.isFinite(r[k]));
  if (data?.app !== 'atom-ride' || !Array.isArray(data.rides) || !data.rides.every(ok)) throw new Error('That is not an Atom Ride backup');
  const byStart = new Map([...data.rides, ...current].map(r => [r.start, r]));
  return {rides: [...byStart.values()].sort((a, b) => a.start - b.start), settings: data.settings || {}};
}
