import {stepSpeed} from './physics.js';
import {gradeAt, heightAt, LENGTH} from './route.js';
import {encodeRide} from './fit.js';
import {connectAtom, fakeAtom} from './bike.js';
import {totals, summarise, WEEK_GOAL_KM} from './stats.js';

const $ = id => document.getElementById(id);
const BIKE_KG = 8;
let bike = null, live = {power: 0, cadence: 0}, lastData = 0;
let running = false, speed = 0, distance = 0, samples = [], lastTick = 0, lastRecord = 0, sentGrade = null;

const stored = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
$('weight').value = stored('weight') || 80;
$('weight').onchange = () => stored('weight', $('weight').value);
$('feel').value = stored('feel') || 50;
$('feel').onchange = () => { stored('feel', $('feel').value); sentGrade = null; };

const load = (k, fallback) => { try { return JSON.parse(stored(k)) ?? fallback; } catch { return fallback; } };
let rides = load('rides', []), simulated = false;

function autosave() { stored('current', JSON.stringify({samples, distance, simulated})); }

function showStats() {
  const t = totals(rides, Date.now());
  $('streak').textContent = t.streak;
  $('week').textContent = t.weekKm.toFixed(1) + ' / ' + WEEK_GOAL_KM + ' km';
  $('totalKm').textContent = Math.floor(t.km).toLocaleString('en-GB') + ' km';
  $('totalTime').textContent = Math.floor(t.hours / 24) + 'd ' + Math.floor(t.hours % 24) + 'h';
  $('totalClimb').textContent = Math.floor(t.elevation).toLocaleString('en-GB') + ' m';
  $('again').hidden = !load('last', null);
}

const saved = load('current', null);
if (saved?.samples?.length) {
  ({samples, distance, simulated} = saved);
  $('finish').disabled = $('discard').disabled = false;
  $('start').textContent = 'Resume';
  $('status').textContent = 'Unfinished ride restored. Connect, then tap Resume.';
}
showStats();

function onData(d) {
  if (d.power !== undefined) live.power = Math.max(0, d.power);
  if (d.cadence !== undefined) live.cadence = d.cadence;
  lastData = Date.now();
}

function ready(b) {
  bike = b; sentGrade = null;
  const sim = b.name === 'Simulated bike';
  simulated = samples.length ? simulated || sim : sim; // an empty ride takes the new bike's type
  $('status').textContent = 'Connected: ' + b.name;
  $('start').disabled = false;
  navigator.wakeLock?.request('screen').catch(() => {});
}

function lost() {
  $('gear').textContent = '–';
  bike = null; running = false; live = {power: 0, cadence: 0};
  $('start').textContent = samples.length ? 'Resume' : 'Start'; $('start').disabled = true;
  autosave();
  $('status').textContent = 'Bike disconnected. Your ride is kept: connect again, then tap Start.';
}

$('connect').onclick = async () => {
  try { bike?.stop?.(); ready(await connectAtom(onData, lost, g => $('gear').textContent = g)); }
  catch (e) { $('status').textContent = 'Could not connect: ' + e.message; }
};
$('fake').onclick = () => { bike?.stop?.(); ready(fakeAtom(onData)); };

$('start').onclick = () => {
  running = !running;
  lastTick = Date.now();
  $('start').textContent = running ? 'Pause' : 'Resume';
  if (samples.length) autosave();
};

function download(list) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([encodeRide(list)], {type: 'application/octet-stream'}));
  a.download = 'atom-ride-' + new Date(list[0].time).toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.fit';
  a.click();
}

function reset() {
  running = false; speed = 0; distance = 0; samples = []; sentGrade = null;
  simulated = bike?.name === 'Simulated bike';
  stored('current', 'null');
  $('start').textContent = 'Start';
  $('finish').disabled = $('discard').disabled = true;
  showStats();
}

$('finish').onclick = () => {
  if (!confirm('Finish this ride?')) return;
  download(samples);
  stored('last', JSON.stringify(samples));
  if (!simulated) { rides.push(summarise(samples)); stored('rides', JSON.stringify(rides)); }
  reset();
};
$('discard').onclick = () => { if (confirm('Discard this ride? It cannot be undone.')) reset(); };
$('again').onclick = () => download(load('last', []));

function draw() {
  const c = $('profile'), x = c.getContext('2d');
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
  const grade = gradeAt(distance);
  if (bike && grade !== sentGrade) { bike.setGrade(grade * $('feel').value / 100); sentGrade = grade; }
  if (running) {
    const dt = Math.min((now - lastTick) / 1000, 2);
    lastTick = now;
    speed = stepSpeed(speed, live.power, grade, Number($('weight').value || 80) + BIKE_KG, dt);
    distance += speed * dt;
    if (now - lastRecord >= 1000) {
      lastRecord = now;
      samples.push({time: now, distance, speed, power: live.power, cadence: live.cadence, height: heightAt(distance)});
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
}, 250);

// Save when the screen locks or you switch apps.
document.addEventListener('visibilitychange', () => { if (document.hidden && samples.length) autosave(); });
