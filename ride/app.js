import {stepSpeed} from './physics.js';
import {newClock, tick} from './clock.js';
import {gradeAt, heightAt, LENGTH} from './route.js';
import {pointAt} from './track.js';
import {encodeRide} from './fit.js';
import {connectAtom, fakeAtom} from './bike.js';
import {WORKOUTS, duration, stepAt, watts} from './workouts.js';
import {makeBackup, readBackup, SETTINGS} from './backup.js';
import {totals, summarise, WEEK_GOAL_KM} from './stats.js';
import {newChase, stepChase, yetiWatts, chaseLabel, MAX_GAP} from './chase.js';

const $ = id => document.getElementById(id);
const BIKE_KG = 8;
let bike = null, live = {power: 0, cadence: 0}, lastData = 0;
let running = false, speed = 0, distance = 0, samples = [], lastTick = 0, rideClock = newClock(0), sentGrade = null;

const stored = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
$('weight').value = stored('weight') || 80;
$('weight').onchange = () => stored('weight', $('weight').value);
$('feel').value = stored('feel') || 50;
$('feel').onchange = () => { stored('feel', $('feel').value); sentGrade = null; };

const load = (k, fallback) => { try { return JSON.parse(stored(k)) ?? fallback; } catch { return fallback; } };
let rides = load('rides', []), simulated = false;
let chase = newChase();
$('chaser').value = stored('chaser') || 'steady';
$('chaser').onchange = () => stored('chaser', $('chaser').value);
$('view').value = stored('view') || '3d';
$('view').onchange = () => stored('view', $('view').value);

let workout = null, intensity = 100, sentTarget = null;
function addGroup(label, list) {
  const group = document.createElement('optgroup');
  group.label = label;
  for (const w of list) group.append(new Option(`${w.type}: ${w.name} (${Math.round(duration(w) / 60)} min)`, w.id));
  $('workout').append(group);
}
const types = ['Recovery', 'Endurance', 'Sweet Spot', 'Threshold', 'VO2 Max', 'Sprinting', 'Climbing'];
const byType = list => types.flatMap(t => list.filter(w => w.type === t));
addGroup('About 30 minutes', byType(WORKOUTS.filter(w => duration(w) <= 35 * 60)));
addGroup('Longer', byType(WORKOUTS.filter(w => duration(w) > 35 * 60)));
function selectWorkout(id) {
  workout = WORKOUTS.find(w => w.id === id) || null;
  $('workout').value = workout?.id || '';
  $('erg').hidden = $('ergButtons').hidden = !workout;
  sentTarget = sentGrade = null;
}
const changeIntensity = by => { intensity = Math.min(150, Math.max(50, intensity + by)); $('intensity').textContent = intensity + '%'; };
$('workout').onchange = () => selectWorkout($('workout').value);
$('easier').onclick = () => changeIntensity(-5);
$('harder').onclick = () => changeIntensity(5);
$('ftp').value = stored('ftp') || 265;
$('ftp').onchange = () => stored('ftp', $('ftp').value);
const clock = sec => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');

let world = null, loading = false, wantWorld = false, shown = 0, shownGap = null, lastFrame = 0;
function view(name) {
  for (const v of ['home', 'ride']) {
    $(v + 'View').hidden = v !== name;
    $('tab' + v[0].toUpperCase() + v.slice(1)).setAttribute('aria-pressed', v === name);
  }
  showWorld(name === 'ride' && $('view').value === '3d');
}
$('tabHome').onclick = () => view('home');
$('tabRide').onclick = $('go').onclick = () => view('ride');
view('home');

// The 3D world is only loaded when wanted. If the phone can't draw it, the numbers screen still works.
function showWorld(on) {
  wantWorld = on;
  const ok = on && !!world;
  document.body.classList.toggle('world', ok);
  $('world').hidden = !ok;
  if (!on || world || loading) return;
  loading = true;
  import('./world.js').then(m => { world = m.createWorld($('world')); showWorld(wantWorld); requestAnimationFrame(frame); })
    .catch(e => { console.warn(e); $('status').textContent = '3D view not available on this phone'; })
    .finally(() => loading = false);
}

const trackOutline = [];
function drawMap(gap) {
  const c = $('map'), x = c.getContext('2d');
  const at = d => { const p = pointAt(d); return [c.width / 2 + p.x * mapScale, c.height / 2 + p.z * mapScale]; };
  if (!trackOutline.length) for (let d = 0; d <= LENGTH; d += 40) trackOutline.push(pointAt(d));
  const mapScale = (c.width / 2 - 14) / Math.max(...trackOutline.map(p => Math.max(Math.abs(p.x), Math.abs(p.z))));
  x.clearRect(0, 0, c.width, c.height);
  x.beginPath();
  trackOutline.forEach(p => x.lineTo(c.width / 2 + p.x * mapScale, c.height / 2 + p.z * mapScale));
  x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke();
  const dot = (d, color) => { x.beginPath(); x.arc(...at(d), 10, 0, 7); x.fillStyle = color; x.fill(); x.lineWidth = 3; x.strokeStyle = '#111'; x.stroke(); };
  if (gap !== null) dot(distance - gap, '#7fc4ff');
  dot(distance, '#f60');
}

// 30 frames a second is smooth enough and keeps the phone cooler.
function frame(now) {
  requestAnimationFrame(frame);
  if ($('world').hidden || document.hidden || now - lastFrame < 32) return;
  const dt = Math.min((now - lastFrame) / 1000, 0.1);
  lastFrame = now;
  // Glide between the 4-a-second ride updates.
  if (Math.abs(distance - shown) > 20) shown = distance;
  else shown += (running ? speed * dt : 0) + (distance - shown) * Math.min(1, dt * 2);
  const gap = $('chaser').value === 'off' ? null : chase.gap;
  shownGap = gap === null ? null : shownGap === null ? gap : shownGap + (gap - shownGap) * Math.min(1, dt * 4);
  const r = $('mirror').getBoundingClientRect();
  world.render({distance: shown, speed: running ? speed : 0, cadence: live.cadence, gap: shownGap, dt,
    inset: gap === null ? null : {x: r.x + 3, y: r.y + 3, w: r.width - 6, h: r.height - 6}});
}

function autosave() { stored('current', JSON.stringify({samples, distance, simulated, workout: workout?.id, intensity, chase})); }

function showStats() {
  const t = totals(rides, Date.now());
  $('streak').textContent = t.streak;
  const goal = Number($('goal').value) || WEEK_GOAL_KM, togo = goal - t.weekKm;
  $('week').textContent = t.weekKm.toFixed(1) + ' / ' + goal + ' km';
  $('weekBar').max = goal; $('weekBar').value = t.weekKm;
  $('togo').textContent = togo > 0 ? togo.toFixed(1) + ' km to go by Sunday' : 'Weekly target done';
  $('totalKm').textContent = Math.floor(t.km).toLocaleString('en-GB') + ' km';
  $('totalTime').textContent = Math.floor(t.hours / 24) + 'd ' + Math.floor(t.hours % 24) + 'h';
  $('totalClimb').textContent = Math.floor(t.elevation).toLocaleString('en-GB') + ' m';
  $('again').hidden = !load('last', null);
}

$('goal').value = stored('goal') || WEEK_GOAL_KM;
const saved = load('current', null);
if (saved?.samples?.length) {
  ({samples, distance, simulated} = saved);
  chase = saved.chase || chase;
  selectWorkout(saved.workout); changeIntensity((saved.intensity || 100) - 100);
  $('workout').disabled = true;
  view('ride');
  $('finish').disabled = $('discard').disabled = false;
  $('start').textContent = 'Resume';
  $('status').textContent = 'Unfinished ride restored. Connect, then tap Resume.';
}
showStats();

$('goal').onchange = () => { stored('goal', $('goal').value); showStats(); };
function onData(d) {
  if (d.power !== undefined) live.power = Math.max(0, d.power);
  if (d.cadence !== undefined) live.cadence = d.cadence;
  lastData = Date.now();
}

function ready(b) {
  // A simulated ride never carries over to the real bike, so it can't stop a real ride counting.
  if (b.name !== 'Simulated bike' && simulated && samples.length) reset();
  bike = b; sentGrade = sentTarget = null;
  $('connect').hidden = b.name !== 'Simulated bike';
  $('disconnect').hidden = false; view('ride');
  const sim = b.name === 'Simulated bike';
  simulated = samples.length ? simulated || sim : sim; // an empty ride takes the new bike's type
  $('status').textContent = 'Connected: ' + b.name;
  $('start').disabled = false;
  keepAwake();
}

function lost() {
  $('connect').hidden = false; $('disconnect').hidden = true;
  $('gear').textContent = '–';
  bike = null; running = false; live = {power: 0, cadence: 0};
  $('start').textContent = samples.length ? 'Resume' : 'Start'; $('start').disabled = true;
  autosave();
  $('status').textContent = 'Bike disconnected. Your ride is kept: connect again, then tap Start.';
}

$('connect').onclick = async () => {
  try { bike?.stop?.(); ready(await connectAtom(onData, lost, g => $('gear').textContent = g)); }
  catch (e) { lost(); $('status').textContent = 'Could not connect: ' + e.message; }
};
$('disconnect').onclick = () => {
  const sim = bike?.name === 'Simulated bike';
  bike?.stop?.();
  if (sim) reset(); // test data only
  lost();
  $('status').textContent = samples.length ? 'Disconnected. Your ride is kept.' : 'Not connected';
};
$('fake').onclick = () => {
  // Disconnecting the simulated bike clears its ride, so it must never take over a real one.
  if (samples.length && !simulated) { $('status').textContent = 'Finish or discard your ride before using the simulated bike.'; return; }
  bike?.stop?.(); ready(fakeAtom(onData));
};

$('start').onclick = () => {
  running = !running;
  $('workout').disabled = true;
  lastTick = Date.now();
  rideClock = newClock(lastTick);
  $('start').textContent = running ? 'Pause' : 'Resume';
  if (samples.length) autosave();
};

function download(list) {
  saveFile('atom-ride-' + new Date(list[0].time).toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.fit',
    new Blob([encodeRide(list)], {type: 'application/octet-stream'}));
}

function reset() {
  running = false; speed = 0; distance = 0; samples = []; sentGrade = null;
  simulated = bike?.name === 'Simulated bike';
  stored('current', 'null');
  $('workout').disabled = false; sentTarget = null;
  intensity = 100; changeIntensity(0);
  chase = newChase();
  $('start').textContent = 'Start';
  $('finish').disabled = $('discard').disabled = true;
  showStats();
}

$('finish').onclick = () => {
  if (!confirm('Finish this ride?')) return;
  download(samples);
  stored('last', JSON.stringify(samples));
  if (!simulated) { rides.push(summarise(samples)); stored('rides', JSON.stringify(rides)); }
  const caught = $('chaser').value === 'off' ? null : chase.caught;
  reset();
  view('home');
  if (caught !== null) $('status').textContent = caught ? `Ride saved. The yeti caught you ${caught} time${caught > 1 ? 's' : ''}.` : 'Ride saved. The yeti never caught you.';
};
$('discard').onclick = () => { if (confirm('Discard this ride? It cannot be undone.')) reset(); };
$('again').onclick = () => download(load('last', []));

function saveFile(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
}
$('backup').onclick = () => {
  const settings = Object.fromEntries(SETTINGS.map(k => [k, stored(k)]).filter(([, v]) => v !== null));
  saveFile('atom-ride-backup-' + new Date().toISOString().slice(0, 10) + '.json', new Blob([makeBackup(rides, settings)], {type: 'application/json'}));
};
$('restore').onclick = () => $('restoreFile').click();
$('restoreFile').onchange = async () => {
  const file = $('restoreFile').files[0];
  if (!file) return;
  try {
    const backup = readBackup(await file.text(), rides);
    stored('rides', JSON.stringify(backup.rides));
    for (const k of SETTINGS) if (typeof backup.settings[k] === 'string') stored(k, backup.settings[k]);
    location.reload();
  } catch (e) { $('status').textContent = 'Could not restore: ' + e.message; }
  $('restoreFile').value = '';
};

function drawWorkout(c, x) {
  const total = duration(workout), top = Math.max(...workout.steps.map(s => s[1]), 100);
  x.clearRect(0, 0, c.width, c.height);
  let at = 0;
  for (const [sec, pct] of workout.steps) {
    const h = (pct || top) / top * (c.height - 10);
    x.fillStyle = !pct ? '#d33' : pct < 60 ? '#778' : pct < 76 ? '#29c' : pct < 91 ? '#3b6' : pct < 106 ? '#fc3' : '#f63';
    x.fillRect(at / total * c.width, c.height - h, Math.max(sec / total * c.width - 1, 1), h);
    at += sec;
  }
  x.fillStyle = '#fff';
  x.fillRect(Math.min(samples.length / total, 1) * c.width - 2, 0, 4, c.height);
}

function drawChase() {
  const on = $('chaser').value !== 'off';
  $('chase').hidden = !on;
  $('mirrorBox').style.visibility = on ? 'visible' : 'hidden';
  if (!on) return;
  const justCaught = chase.caught && chase.wait > 0;
  $('chaseText').textContent = chaseLabel(chase);
  const close = running && (justCaught || chase.gap < 20);
  $('chase').classList.toggle('close', close);
  $('mirrorBox').classList.toggle('close', close);
  $('chaseText2').textContent = $('chaseText').textContent;
  // Far left when he's well back, touching the bike when he's on you.
  $('yeti').style.left = `calc((100% - 66px) * ${1 - chase.gap / MAX_GAP})`;
}

function draw() {
  const c = $('profile'), x = c.getContext('2d');
  if (workout) return drawWorkout(c, x);
  const heights = Array.from({length: 201}, (_, i) => heightAt(i / 200 * (LENGTH - 1)));
  const lo = Math.min(...heights), hi = Math.max(...heights);
  const py = h => c.height - 20 - (h - lo) / (hi - lo || 1) * (c.height - 40);
  x.clearRect(0, 0, c.width, c.height);
  x.beginPath(); x.moveTo(0, c.height);
  heights.forEach((h, i) => x.lineTo(i / 200 * c.width, py(h)));
  x.lineTo(c.width, c.height); x.fillStyle = '#3d6b55'; x.fill();
  const d = distance % LENGTH;
  x.beginPath(); x.arc(d / LENGTH * c.width, py(heightAt(d)), 9, 0, 7); x.fillStyle = '#f60'; x.fill();
}

setInterval(() => {
  const now = Date.now();
  if (now - lastData > 3000) live = {power: 0, cadence: 0};
  const grade = workout ? 0 : gradeAt(distance);
  let target = 0;
  const step = workout && stepAt(workout, samples.length);
  if (step) {
    const ftp = Number($('ftp').value) || 200;
    target = step.pct ? watts(step.pct, ftp, intensity) : 0;
    if (bike && target !== sentTarget) {
      if (target) bike.setPower(target); else bike.setGrade(0);
      sentTarget = target;
    }
    $('target').textContent = target ? target + ' W' : 'SPRINT';
    $('total').textContent = clock(Math.max(0, duration(workout) - samples.length));
    $('left').textContent = step.done ? 'Done' : clock(Math.ceil(step.left));
    $('next').textContent = step.next === undefined ? '-' : step.next ? watts(step.next, ftp, intensity) + ' W' : 'SPRINT';
  } else if (bike && grade !== sentGrade) { bike.setGrade(grade * $('feel').value / 100); sentGrade = grade; }
  if (running) {
    const dt = Math.min((now - lastTick) / 1000, 2);
    lastTick = now;
    speed = stepSpeed(speed, live.power, grade, Number($('weight').value || 80) + BIKE_KG, dt);
    distance += speed * dt;
    const level = $('chaser').value;
    if (level !== 'off') {
      const caught = stepChase(chase, {riderSpeed: speed, power: live.power, grade, dt,
        watts: yetiWatts(level, Number($('ftp').value) || 200, target), mass: Number($('weight').value || 80) + BIKE_KG});
      if (caught) navigator.vibrate?.([300, 100, 300]);
    }
    const at = tick(rideClock, now);
    if (at !== null) {
      samples.push({time: at, distance, speed, power: live.power, cadence: live.cadence, height: workout ? 0 : heightAt(distance)});
      $('finish').disabled = $('discard').disabled = false;
      if (samples.length % 5 === 0) autosave();
    }
  }
  $('power').textContent = live.power;
  $('cadence').textContent = Math.round(live.cadence);
  $('speed').textContent = (running ? speed * 3.6 : 0).toFixed(1);
  $('distance').textContent = (distance / 1000).toFixed(2);
  const s = samples.length;
  $('time').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  $('grade').textContent = grade + '%';
  draw();
  drawChase();
  document.body.classList.toggle('going', running);
  if (!$('world').hidden) drawMap($('chaser').value === 'off' ? null : chase.gap);
}, 250);

// Save when the screen locks or you switch apps.
document.addEventListener('visibilitychange', () => { if (document.hidden && samples.length) autosave(); });

// Android drops the screen lock when you switch apps, so take it again on return.
function keepAwake() { navigator.wakeLock?.request('screen').catch(() => {}); }
document.addEventListener('visibilitychange', () => { if (!document.hidden && bike) keepAwake(); });

navigator.serviceWorker?.register('sw.js').catch(console.warn);
