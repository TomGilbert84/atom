import {stepSpeed} from './physics.js';
import {gradeAt, heightAt, LENGTH} from './route.js';
import {encodeRide} from './fit.js';
import {connectAtom, fakeAtom} from './bike.js';

const $ = id => document.getElementById(id);
const BIKE_KG = 8;
let bike = null, live = {power: 0, cadence: 0}, lastData = 0;
let running = false, speed = 0, distance = 0, samples = [], lastTick = 0, lastRecord = 0, sentGrade = null;

const stored = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
$('weight').value = stored('weight') || 80;
$('weight').onchange = () => stored('weight', $('weight').value);

function onData(d) {
  if (d.power !== undefined) live.power = Math.max(0, d.power);
  if (d.cadence !== undefined) live.cadence = d.cadence;
  lastData = Date.now();
}

function ready(b) {
  bike = b; sentGrade = null;
  $('status').textContent = 'Connected: ' + b.name;
  $('start').disabled = false;
  navigator.wakeLock?.request('screen').catch(() => {});
}

function lost() {
  bike = null; running = false; live = {power: 0, cadence: 0};
  $('start').textContent = 'Start'; $('start').disabled = true;
  $('status').textContent = 'Bike disconnected. Your ride is kept: connect again, then tap Start.';
}

$('connect').onclick = async () => {
  try { bike?.stop?.(); ready(await connectAtom(onData, lost)); }
  catch (e) { $('status').textContent = 'Could not connect: ' + e.message; }
};
$('fake').onclick = () => { bike?.stop?.(); ready(fakeAtom(onData)); };

$('start').onclick = () => {
  running = !running;
  lastTick = Date.now();
  $('start').textContent = running ? 'Pause' : 'Resume';
};

$('finish').onclick = () => {
  running = false; $('start').textContent = 'Resume';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([encodeRide(samples)], {type: 'application/octet-stream'}));
  a.download = 'atom-ride-' + new Date(samples[0].time).toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.fit';
  a.click();
};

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
  if (bike && grade !== sentGrade) { bike.setGrade(grade); sentGrade = grade; }
  if (running) {
    const dt = Math.min((now - lastTick) / 1000, 2);
    lastTick = now;
    speed = stepSpeed(speed, live.power, grade, Number($('weight').value || 80) + BIKE_KG, dt);
    distance += speed * dt;
    if (now - lastRecord >= 1000) {
      lastRecord = now;
      samples.push({time: now, distance, speed, power: live.power, cadence: live.cadence, height: heightAt(distance)});
      $('finish').disabled = false;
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

window.onbeforeunload = () => samples.length ? true : undefined;
