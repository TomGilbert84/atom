import {WB_SERVICE, WB_NOTIFY, parseGear} from './gear.js';

export function parseBikeData(dv) {
  const flags = dv.getUint16(0, true);
  const out = {};
  let i = 2;
  const u16 = () => { const v = dv.getUint16(i, true); i += 2; return v; };
  const s16 = () => { const v = dv.getInt16(i, true); i += 2; return v; };
  if (!(flags & 1)) out.speed = u16() / 100;
  if (flags & 2) u16();
  if (flags & 4) out.cadence = u16() / 2;
  if (flags & 8) u16();
  if (flags & 16) { out.distance = dv.getUint16(i, true) + (dv.getUint8(i + 2) << 16); i += 3; }
  if (flags & 32) out.resistance = s16();
  if (flags & 64) out.power = s16();
  if (flags & 128) s16();
  if (flags & 256) i += 5;
  if (flags & 512) out.heartRate = dv.getUint8(i++);
  return out;
}

export function simCommand(gradePct) {
  const dv = new DataView(new ArrayBuffer(7));
  dv.setUint8(0, 0x11);
  dv.setInt16(1, 0, true);                              // wind, 0.001 m/s
  dv.setInt16(3, Math.round(gradePct * 100), true);     // grade, 0.01 %
  dv.setUint8(5, 40);                                   // rolling resistance 0.0040
  dv.setUint8(6, 51);                                   // wind resistance 0.51 kg/m
  return dv;
}

export async function connectAtom(onData, onDisconnect, onGear) {
  if (!navigator.bluetooth) throw new Error('Use Chrome on Android over HTTPS');
  const device = await navigator.bluetooth.requestDevice({
    filters: [{services: [0x1826]}, {namePrefix: 'Wattbike'}], optionalServices: [0x1826, WB_SERVICE]});
  device.addEventListener('gattserverdisconnected', onDisconnect);
  const server = await device.gatt.connect();
  const ftms = await server.getPrimaryService(0x1826);
  const data = await ftms.getCharacteristic(0x2ad2);
  data.addEventListener('characteristicvaluechanged', e => onData(parseBikeData(e.target.value)));
  await data.startNotifications();
  const control = await ftms.getCharacteristic(0x2ad9);
  await control.startNotifications();
  let queue = Promise.resolve();
  const send = bytes => (queue = queue.then(() => control.writeValueWithResponse(bytes)).catch(console.warn));
  await send(Uint8Array.of(0x00));
  await send(Uint8Array.of(0x07));
  try { // the gear display is optional: the ride works without it
    const gears = await (await server.getPrimaryService(WB_SERVICE)).getCharacteristic(WB_NOTIFY);
    gears.addEventListener('characteristicvaluechanged', e => {
      const gear = parseGear(e.target.value);
      if (gear) onGear(gear);
    });
    await gears.startNotifications();
  } catch (e) { console.warn('No gear data', e); }
  return {name: device.name,
    stop: () => { device.removeEventListener('gattserverdisconnected', onDisconnect); device.gatt.disconnect(); },
    setGrade: g => send(simCommand(g)),
    setPower: w => send(Uint8Array.of(0x05, w & 255, w >> 8))};
}

export function fakeAtom(onData) {
  let power = 180;
  const timer = setInterval(() => onData({power, cadence: 85}), 250);
  return {name: 'Simulated bike', setGrade: () => { power = 180; }, setPower: w => { power = w; }, stop: () => clearInterval(timer)};
}
